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
  },
  {
    _id: "64a000000000000000000005",
    name: "Gamepad Double Wireless",
    category: "Gamepad",
    description: "Wireless double gamepad",
    price: 18000,
    stock: 20
  },
  {
    _id: "64a000000000000000000006",
    name: "Gamepad Single Wireless",
    category: "Gamepad",
    description: "Wireless single gamepad",
    price: 14000,
    stock: 12
  },
  {
    _id: "64a000000000000000000007",
    name: "Wireless Mouse",
    category: "Mouse",
    description: "Wireless computer mouse",
    price: 9500,
    stock: 20
  },
  {
    _id: "64a000000000000000000008",
    name: "Printer Model Unpriced",
    category: "Printers",
    description: "Printer with no catalog price",
    stock: 3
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

test("checks live price without adding an unsolicited stock count", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );

  assert.match(result.reply, /₦22,000 each/);
  assert.doesNotMatch(result.reply, /4 in stock/);
  assert.equal(result.items[0].productId, products[0]._id);
});

test("resolves a numbered selection from the previous product options", async () => {
  const options = await getSalesAssistantReply(
    [{ role: "user", content: "wireless" }],
    { ProductModel }
  );
  const selection = await getSalesAssistantReply([
    { role: "user", content: "wireless" },
    { role: "assistant", content: options.reply },
    { role: "user", content: "3" }
  ], { ProductModel, lastOptions: options.lastOptions });

  assert.deepEqual(Object.keys(options.lastOptions), ["1", "2", "3"]);
  assert.match(selection.reply, /Got it — Wireless Mouse \(₦9,500\)/);
  assert.match(selection.reply, /How many are you looking for/);
  assert.match(selection.handoff, /Looking for: Wireless Mouse/);
  assert.match(selection.handoff, /Quantity: 1/);
  assert.match(selection.handoff, /Price: ₦9,500 each/);
  assert.equal(selection.items[0].productId, products[6]._id);
  assert.deepEqual(selection.lastOptions, {});
});

test("routes plain agent requests before repeating catalog replies and carries selected items", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "sales assistant" }],
    { ProductModel, items: [{ productId: products[0]._id, quantity: 2 }] }
  );

  assert.equal(result.mode, "HOT_AGENT_HANDOFF");
  assert.match(result.reply, /hot agents right now/);
  assert.match(result.handoff, /Looking for: HP 78A Toner Cartridge/);
  assert.match(result.handoff, /Quantity: 2/);
  assert.match(result.handoff, /Price: ₦22,000 each \(total ₦44,000\)/);
  assert.equal(result.items[0].quantity, 2);

  const namedAgent = await getSalesAssistantReply(
    [{ role: "user", content: "Chat with Madam Steve" }],
    { ProductModel }
  );
  assert.equal(namedAgent.mode, "HOT_AGENT_HANDOFF");
});

test("routes an unmatched model to hot agents with its exact query in the handoff", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "bizhub 163" }],
    { ProductModel }
  );
  const prefixedQuery = await getSalesAssistantReply(
    [{ role: "user", content: "Do you have Bizhub 163?" }],
    { ProductModel }
  );
  const genericQuestion = await getSalesAssistantReply(
    [{ role: "user", content: "Do you have something?" }],
    { ProductModel }
  );

  assert.equal(result.mode, "UNMATCHED_TO_HOT_AGENTS");
  assert.match(result.reply, /didn’t find a direct catalog listing or price for "bizhub 163"/i);
  assert.equal(result.handoff, `Hello Steve Computer Warehouse, I'm looking for "bizhub 163" (not listed in the catalog). Could you check availability, pricing, or sourcing options for me?`);
  assert.match(prefixedQuery.handoff, /looking for "Bizhub 163" \(not listed in the catalog\)/);
  assert.doesNotMatch(result.handoff, /Unmatched catalog request|Recent conversation|Assistant:|Customer:/);
  assert.doesNotMatch(genericQuestion.reply, /hot agents right now|catalog listing/);
});

test("routes a catalog product with no listed price to the hot agents", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "Printer Model Unpriced" }],
    { ProductModel }
  );

  assert.match(result.reply, /no listed price/i);
  assert.match(result.handoff, /Looking for: Printer Model Unpriced/);
  assert.match(result.handoff, /Quantity: 1/);
});

test("asks only for quantity after confirming a product and handles bundle/delivery requests", async () => {
  const quote = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );
  const quantity = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: quote.reply },
    { role: "user", content: "2" }
  ], { ProductModel, items: quote.items });
  const options = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: quote.reply },
    { role: "user", content: "bundle/delivery options" }
  ], { ProductModel, items: quote.items });

  assert.match(quote.reply, /How many are you looking for\?/);
  assert.doesNotMatch(quote.reply, /another quantity|bundle\/delivery options/);
  assert.match(quantity.reply, /2 × ₦22,000 each = ₦44,000/);
  assert.match(options.reply, /Which area should we deliver to/);
  assert.match(options.handoff, /Looking for: HP 78A Toner Cartridge/);
  assert.match(options.handoff, /Quantity: 1/);
});

test("only states qualitative availability unless stock counts are enabled", async () => {
  const conversation = [{ role: "user", content: "Is HP 78A cartridge in stock?" }];
  const result = await getSalesAssistantReply(conversation, { ProductModel });
  const withCounts = await getSalesAssistantReply(conversation, {
    ProductModel,
    settings: { showStockCount: true }
  });

  assert.match(result.reply, /listed as available/);
  assert.doesNotMatch(result.reply, /4 in stock/);
  assert.match(withCounts.reply, /4 in stock/);
});

test("hides product and service prices when configured", async () => {
  const productReply = await getSalesAssistantReply(
    [{ role: "user", content: "Office Printer" }],
    { ProductModel, settings: { showPrices: false } }
  );
  const serviceReply = await getSalesAssistantReply(
    [{ role: "user", content: "POS pricing" }],
    { ProductModel, settings: { showPrices: false } }
  );

  assert.doesNotMatch(productReply.reply, /₦\s?\d/);
  assert.match(productReply.reply, /price available on request/i);
  assert.doesNotMatch(serviceReply.reply, /₦\s?\d/);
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

  assert.match(updated.reply, /2 × ₦22,000 each = ₦44,000/);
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

test("prepares a handoff after the customer asks to speak with an agent", async () => {
  const quote = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    { ProductModel }
  );
  const confirmation = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: `${quote.reply} Should I prepare a WhatsApp summary?` },
    { role: "user", content: "speak with a sales assistant" }
  ], { ProductModel, items: quote.items });

  assert.match(confirmation.reply, /hot agents right now/);
  assert.match(confirmation.handoff, /Looking for: HP 78A Toner Cartridge/);
  assert.match(confirmation.handoff, /Quantity: 1/);
  assert.doesNotMatch(confirmation.handoff, /Recent conversation|Assistant:|Customer:/);
});

test("routes loan calculations to a sales assistant with the amount in the handoff", async () => {
  const question = await getSalesAssistantReply(
    [{ role: "user", content: "Can I get a loan?" }],
    { ProductModel }
  );
  const result = await getSalesAssistantReply([
    { role: "user", content: "Can I get a loan?" },
    { role: "assistant", content: question.reply },
    { role: "user", content: "My budget is ₦250,000, with ₦50,000 upfront over 6 months." }
  ], { ProductModel });

  assert.match(question.reply, /target budget/);
  assert.match(result.reply, /route this to a sales assistant now/);
  assert.match(result.handoff, /Budget \/ plan:/);
  assert.match(result.handoff, /₦250,000/);
  assert.match(result.handoff, /₦50,000 upfront over 6 months/);
  assert.doesNotMatch(result.handoff, /Assistant:|Customer:|Recent conversation/);
});

test("hands off a loan request when the customer confirms they are ready", async () => {
  const result = await getSalesAssistantReply([
    { role: "user", content: "I need financing for a computer." },
    { role: "assistant", content: "What item or target budget are you considering?" },
    { role: "user", content: "I've calculated it and I'm ready to proceed." }
  ], { ProductModel });

  assert.match(result.reply, /route this to a sales assistant now/);
  assert.match(result.handoff, /Budget \/ plan:/);
});

test("keeps earlier quoted prices out of WhatsApp summaries when prices are hidden", async () => {
  const result = await getSalesAssistantReply([
    { role: "user", content: "HP 78A cartridge" },
    { role: "assistant", content: "HP 78A is ₦22,000 each. 4 in stock." },
    { role: "user", content: "Talk to Madam Steve" }
  ], { ProductModel, settings: { showPrices: false } });

  assert.match(result.reply, /hot agents right now/);
  assert.doesNotMatch(result.handoff, /₦22,000/);
  assert.doesNotMatch(result.handoff, /4 in stock/);
});

test("keeps unavailable stock internal unless the customer asks about it", async () => {
  const result = await getSalesAssistantReply(
    [{ role: "user", content: "Office Printer" }],
    { ProductModel }
  );
  const availability = await getSalesAssistantReply(
    [{ role: "user", content: "Is the Office Printer in stock?" }],
    { ProductModel }
  );

  assert.match(result.reply, /₦150,000 each/);
  assert.doesNotMatch(result.reply, /out of stock|in stock/);
  assert.match(availability.reply, /out of stock/);
  assert.doesNotMatch(availability.reply, /\d+ in stock/);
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

test("applies assistant pause, catalog, service, tone, and handoff-template settings", async () => {
  const paused = await getSalesAssistantReply(
    [{ role: "user", content: "I need a laptop" }],
    { ProductModel, settings: { salesAssistantEnabled: false } }
  );
  assert.equal(paused.mode, "SALES_ASSISTANT_PAUSED");
  assert.match(paused.reply, /assistant is paused/i);
  assert.match(paused.handoff, /Request: I need a laptop/);

  const catalogPaused = await getSalesAssistantReply(
    [{ role: "user", content: "bizhub 163" }],
    { ProductModel, settings: { salesAssistantProductsEnabled: false } }
  );
  assert.match(catalogPaused.reply, /product catalog is paused/i);
  assert.match(catalogPaused.handoff, /looking for "bizhub 163"/);
  assert.doesNotMatch(catalogPaused.handoff, /not listed in the catalog/);

  const serviceDisabled = await getSalesAssistantReply(
    [{ role: "user", content: "I need CCTV installation" }],
    { ProductModel, settings: { salesAssistantServices: ["pos"] } }
  );
  assert.equal(serviceDisabled.mode, "SERVICE_TO_HOT_AGENTS");
  assert.match(serviceDisabled.handoff, /Service: CCTV installation/);

  const customized = await getSalesAssistantReply(
    [{ role: "user", content: "HP 78A cartridge" }],
    {
      ProductModel,
      settings: {
        salesAssistantTone: "professional",
        salesAssistantHandoffTemplate: "Hello team,\n{context}\nThank you."
      }
    }
  );
  assert.match(customized.handoff, /^Hello team,/);
  assert.match(customized.handoff, /Price: ₦22,000 each/);

  const professional = await getSalesAssistantReply([
    { role: "user", content: "I need a loan for a computer." },
    { role: "user", content: "I'm ready to proceed." }
  ], { ProductModel, settings: { salesAssistantTone: "professional" } });
  assert.match(professional.reply, /I will route this to a sales assistant/);
});
