const test = require("node:test");
const assert = require("node:assert/strict");
const { executeSalesTool, getSalesAssistantReply, tools } = require("./salesAssistantService");

const products = new Map([
  ["64a000000000000000000001", {
    _id: "64a000000000000000000001",
    name: "Printer A",
    price: 100000,
    discountPrice: 90000,
    stock: 3
  }],
  ["64a000000000000000000002", {
    _id: "64a000000000000000000002",
    name: "Printer B",
    price: 50000,
    stock: 0
  }]
]);

const ProductModel = {
  findById: async (id) => products.get(id) || null
};

test("exposes the requested grounded catalog and handoff tools", () => {
  assert.deepEqual(
    tools.map((tool) => tool.function.name),
    ["search_products", "get_service_info", "calculate_bundle", "prepare_handoff"]
  );
});

test("runs a live catalog tool call and returns the model response", async () => {
  let callCount = 0;
  const SearchModel = {
    find: () => ({
      select() { return this; },
      limit() { return this; },
      lean: async () => [{
        _id: "64a000000000000000000001",
        name: "HP 78A toner",
        price: 25000,
        stock: 4
      }]
    })
  };
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "Do you have HP 78A toner?" }],
    {
      apiKey: "test-key",
      ProductModel: SearchModel,
      completionRequest: async (apiKey, model, messages) => {
        assert.equal(apiKey, "test-key");
        assert.ok(model);
        callCount += 1;
        if (callCount === 1) {
          return {
            role: "assistant",
            tool_calls: [{
              id: "call-1",
              type: "function",
              function: { name: "search_products", arguments: '{"query":"HP 78A toner"}' }
            }]
          };
        }
        assert.match(messages[messages.length - 1].content, /"unitPriceNaira":25000/);
        return { role: "assistant", content: "Yes, the catalog lists it at ₦25,000 with 4 in stock." };
      }
    }
  );

  assert.equal(callCount, 2);
  assert.match(result.reply, /₦25,000/);
});

test("returns only published service facts and quote requirements", async () => {
  const pos = await executeSalesTool("get_service_info", { service: "pos" });
  const repairs = await executeSalesTool("get_service_info", { service: "repairs" });

  assert.match(pos.details.join(" "), /₦150,000/);
  assert.match(pos.details.join(" "), /24–48 hours/);
  assert.match(repairs.details.join(" "), /No repair price is published/);
  assert.ok(repairs.quoteRequirements.includes("device type and model"));
});

test("searches live products using all query terms and returns actual stock and price", async () => {
  let capturedQuery;
  const SearchModel = {
    find: (query) => {
      capturedQuery = query;
      return {
        select() { return this; },
        limit() { return this; },
        lean: async () => [{
          _id: "64a000000000000000000001",
          name: "HP 78A toner cartridge",
          category: "Toner",
          price: 25000,
          stock: 4
        }]
      };
    }
  };
  const result = await executeSalesTool("search_products", { query: "HP 78A toner" }, { ProductModel: SearchModel });

  assert.equal(capturedQuery.$and.length, 3);
  assert.equal(result.products[0].name, "HP 78A toner cartridge");
  assert.equal(result.products[0].unitPriceNaira, 25000);
  assert.equal(result.products[0].stock, 4);
});

test("calculates bundle totals from current discounted catalog prices and reports stock", async () => {
  const result = await executeSalesTool("calculate_bundle", {
    items: [
      { productId: "64a000000000000000000001", quantity: 2 },
      { productId: "64a000000000000000000002", quantity: 1 }
    ]
  }, { ProductModel });

  assert.equal(result.totalNaira, 230000);
  assert.equal(result.discountApplied, false);
  assert.deepEqual(result.products.map((item) => item.available), [true, false]);
  assert.equal(result.products[0].unitPriceNaira, 90000);
});

test("does not calculate a bundle total when any item has no catalog price", async () => {
  const MissingPriceModel = {
    findById: async () => ({
      _id: "64a000000000000000000001",
      name: "Unpriced item",
      price: 0,
      stock: 5
    })
  };
  const result = await executeSalesTool("calculate_bundle", {
    items: [{ productId: "64a000000000000000000001", quantity: 1 }]
  }, { ProductModel: MissingPriceModel });

  assert.equal(result.totalNaira, null);
  assert.equal(result.products[0].lineTotalNaira, null);
});

test("prepares a handoff with the verified catalog total and recent conversation", async () => {
  const result = await executeSalesTool("prepare_handoff", {
    items: [{ productId: "64a000000000000000000001", quantity: 1 }],
    serviceNotes: "",
    location: "Benin City",
    customerName: "Ada",
    customerContact: "",
    deliveryPreference: "Pickup",
    additionalNotes: ""
  }, {
    ProductModel,
    messages: [{ role: "user", content: "I would like to buy one Printer A." }]
  });

  assert.match(result.message, /Customer: Ada/);
  assert.match(result.message, /Catalog total: ₦90,000/);
  assert.match(result.message, /Recent conversation:\nCustomer: I would like to buy one Printer A\./);
  assert.match(result.note, /must choose and click a WhatsApp link/);
});

test("rejects a chat request if the server-side OpenAI key is not configured", async () => {
  await assert.rejects(
    getSalesAssistantReply([{ role: "user", content: "Hi" }], {}),
    (error) => error.status === 503
  );
});
