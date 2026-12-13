const test = require("node:test");
const assert = require("node:assert/strict");
const { executeSalesTool, getSalesAssistantReply } = require("./salesAssistantService");

const products = [
  {
    _id: "64a000000000000000000001",
    name: "HP 78A Toner Cartridge",
    category: "Toner",
    description: "Black printer cartridge",
    price: 25000,
    discountPrice: 22000,
    stock: 4
  },
  {
    _id: "64a000000000000000000002",
    name: "Canon 725 Cartridge",
    category: "Toner",
    description: "Canon printer cartridge",
    price: 30000,
    stock: 2
  },
  {
    _id: "64a000000000000000000003",
    name: "A4 Printer Paper",
    category: "Paper",
    description: "Ream of printer paper",
    price: 5000,
    stock: 10
  },
  {
    _id: "64a000000000000000000004",
    name: "Office Printer",
    category: "Printers",
    description: "Laser printer",
    price: 150000,
    stock: 0
  }
];

const ProductModel = {
  find: (query) => {
    const terms = (query.$or || []).flatMap((clause) => clause.$or || []);
    const matches = products.filter((product) => terms.some((term) =>
      Object.entries(term).some(([field, matcher]) => matcher.test(product[field] || ""))
    ));
    return {
      select() { return this; },
      limit() { return this; },
      lean: async () => matches
    };
  },
  findById: async (id) => products.find((product) => product._id === id) || null
};

test("asks which cartridge model when the catalog has multiple matches", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "Cartridge" }],
    { ProductModel }
  );

  assert.match(result.reply, /Which one are you looking for\?/);
  assert.match(result.reply, /HP 78A Toner Cartridge/);
  assert.match(result.reply, /Canon 725 Cartridge/);
  assert.equal(result.items.length, 0);
});

test("does not hand off an ambiguous product request before clarifying its model", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "I want to buy a cartridge" }],
    { ProductModel }
  );

  assert.match(result.reply, /Which one are you looking for/);
  assert.equal(result.handoff, null);
});

test("checks live price and stock for the requested model", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );

  assert.match(result.reply, /₦22,000 each/);
  assert.match(result.reply, /4 in stock/);
  assert.equal(result.items[0].productId, products[0]._id);
});

test("keeps a product in context and recalculates quantity changes", async () => {
  const initial = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );
  const updated = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: initial.reply },
    { role: "user", content: "2 instead of 1" }
  ], { ProductModel, items: initial.items });

  assert.match(updated.reply, /2 comes to ₦44,000/);
  assert.equal(updated.items[0].quantity, 2);
});

test("adds a catalog product to the existing selection and calculates a bundle total", async () => {
  const initial = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );
  const bundle = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: initial.reply },
    { role: "user", content: "Also add paper" }
  ], { ProductModel, items: initial.items });

  assert.equal(bundle.items.length, 2);
  assert.match(bundle.reply, /Total: ₦27,000/);
  assert.match(bundle.reply, /no bundle discount/);
});

test("prepares a WhatsApp handoff only after the customer confirms", async () => {
  const quote = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );
  const confirmation = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: quote.reply },
    { role: "user", content: "Yes" }
  ], { ProductModel, items: quote.items });

  assert.match(confirmation.reply, /prepared your request/);
  assert.match(confirmation.handoff, /HP 78A Toner Cartridge x1/);
  assert.match(confirmation.handoff, /Recent conversation:/);
});

test("does not claim unavailable stock or invent a missing product price", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "Office Printer" }],
    { ProductModel }
  );

  assert.match(result.reply, /₦150,000 each/);
  assert.match(result.reply, /out of stock/);
});

test("returns service facts and short scoping questions without an AI provider", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "I need CCTV installation" }],
    { ProductModel }
  );

  assert.match(result.reply, /setup, configuration, and maintenance/);
  assert.match(result.reply, /Which area is the site in/);
});

test("switches from a service question to a new product enquiry", async () => {
  const serviceReply = await getSalesAssistantReply(
    [{ role: "user", content: "I need CCTV installation" }],
    { ProductModel }
  );
  const productReply = await getSalesAssistantReply([
    { role: "user", content: "I need CCTV installation" },
    { role: "assistant", content: serviceReply.reply },
    { role: "user", content: "I also need HP 78A toner" }
  ], { ProductModel });

  assert.match(productReply.reply, /HP 78A Toner Cartridge/);
  assert.match(productReply.reply, /₦22,000/);
});

test("calculates bundles from current discounted prices and reports unavailable items", async () => {
  const result = await executeSalesTool("calculate_bundle", {
    items: [
      { productId: products[0]._id, quantity: 2 },
      { productId: products[3]._id, quantity: 1 }
    ]
  }, { ProductModel });

  assert.equal(result.totalNaira, 194000);
  assert.equal(result.discountApplied, false);
  assert.deepEqual(result.products.map((item) => item.available), [true, false]);
});

test("returns a general clarification when no product is confirmed", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "Do you have something?" }],
    { ProductModel }
  );

  assert.match(result.reply, /Which product or service are you looking for/);
  assert.doesNotMatch(result.reply, /₦/);
});
