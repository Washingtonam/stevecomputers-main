const axios = require("axios");
const Product = require("../models/Product");
const { getServiceInfo } = require("./salesAssistantCatalog");

const tools = [
  {
    type: "function",
    function: {
      name: "search_products",
      description: "Search the live product catalog by name, category, model, or compatibility terms. Use this before stating product prices or stock.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", minLength: 2, maxLength: 100 } },
        required: ["query"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_service_info",
      description: "Get verified service descriptions, published prices, and details needed for a quote.",
      parameters: {
        type: "object",
        properties: { service: { type: "string", enum: ["pos", "cctv", "repairs", "training"] } },
        required: ["service"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "calculate_bundle",
      description: "Calculate a bundle total using current catalog product IDs and prices. Search for products first. No additional discounts are applied.",
      parameters: {
        type: "object",
        properties: {
          items: {
            type: "array",
            minItems: 1,
            maxItems: 10,
            items: {
              type: "object",
              properties: {
                productId: { type: "string" },
                quantity: { type: "integer", minimum: 1, maximum: 100 }
              },
              required: ["productId", "quantity"],
              additionalProperties: false
            }
          }
        },
        required: ["items"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "prepare_handoff",
      description: "Prepare a WhatsApp summary for a customer who has asked to buy, book, or speak with the team. This only prepares the message; the customer must click a WhatsApp link to send it.",
      parameters: {
        type: "object",
        properties: {
          items: {
            type: "array",
            maxItems: 10,
            items: {
              type: "object",
              properties: {
                productId: { type: "string" },
                quantity: { type: "integer", minimum: 1, maximum: 100 }
              },
              required: ["productId", "quantity"],
              additionalProperties: false
            }
          },
          serviceNotes: { type: "string", maxLength: 1000 },
          location: { type: "string", maxLength: 200 },
          customerName: { type: "string", maxLength: 100 },
          customerContact: { type: "string", maxLength: 100 },
          deliveryPreference: { type: "string", maxLength: 200 },
          additionalNotes: { type: "string", maxLength: 1000 }
        },
        required: ["items", "serviceNotes", "location", "customerName", "customerContact", "deliveryPreference", "additionalNotes"],
        additionalProperties: false
      }
    }
  }
];

const instructions = [
  "You are the Steve Computer Warehouse sales assistant. Be warm, consultative, concise, and conversational; do not make customers fill out a fixed questionnaire.",
  "Use search_products for product availability, stock, compatibility, and every current product price. Never guess a model, stock status, or price. A catalog listing is not a reservation or guarantee.",
  "Use get_service_info for service details. Only quote published POS package prices returned by that tool; do not invent prices, coverage, or service availability. State clearly when a service needs a custom quote.",
  "For combinations, search each item and use calculate_bundle. Explain line prices, quantities, total, stock, and that no extra discount was applied. Do not imply compatibility unless verified by catalog facts or confirmed by the customer.",
  "Ask no more than one or two useful clarifying questions at a time. Handle corrections and follow-ups in context, updating quantities or location when the customer changes them.",
  "Offer relevant add-ons once, with transparent catalog prices when available; let the customer decline without pressure.",
  "Use prepare_handoff only after the customer says they are ready to buy, book, or talk to a person. Collect only useful missing handoff details, prepare the complete summary, and tell the customer they must click a WhatsApp link to send it. Never claim a message was sent.",
  "Keep replies grounded in tool results. If a product cannot be found, say it is not confirmed in the catalog and offer a human check. Never fill gaps with plausible guesses.",
  "All prices are in Nigerian naira. Keep customer-provided details and conversation context private; do not request payment credentials."
].join("\n");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getUnitPrice = (product) => {
  const discountedPrice = Number(product.discountPrice);
  const price = Number(product.price);
  return Number.isFinite(discountedPrice) && discountedPrice > 0
    ? discountedPrice
    : Number.isFinite(price) && price > 0 ? price : null;
};

const getProductById = async (ProductModel, productId) => {
  if (!/^[a-f\d]{24}$/i.test(productId)) return null;
  return ProductModel.findById(productId);
};

const searchProducts = async (ProductModel, query) => {
  const search = typeof query === "string" ? query.trim().slice(0, 100) : "";
  if (search.length < 2) return { products: [] };
  const terms = search.split(/\s+/).filter(Boolean).slice(0, 8);
  const products = await ProductModel.find({
    $and: terms.map((term) => {
      const matcher = new RegExp(escapeRegex(term), "i");
      return { $or: [{ name: matcher }, { category: matcher }, { description: matcher }] };
    })
  }).select("name category description price discountPrice stock").limit(8).lean();

  return {
    products: products.map((product) => ({
      productId: String(product._id),
      name: product.name,
      category: product.category || "",
      description: product.description || "",
      unitPriceNaira: getUnitPrice(product),
      stock: Math.max(0, Number(product.stock) || 0)
    }))
  };
};

const calculateBundle = async (ProductModel, items) => {
  const products = [];
  for (const item of items) {
    const product = await getProductById(ProductModel, item.productId);
    if (!product) {
      products.push({ productId: item.productId, quantity: item.quantity, found: false });
      continue;
    }
    const unitPriceNaira = getUnitPrice(product);
    const stock = Math.max(0, Number(product.stock) || 0);
    products.push({
      productId: String(product._id),
      name: product.name,
      quantity: item.quantity,
      unitPriceNaira,
      lineTotalNaira: unitPriceNaira === null ? null : unitPriceNaira * item.quantity,
      stock,
      available: stock >= item.quantity,
      found: true
    });
  }

  const totalNaira = products.every((product) => product.found && product.lineTotalNaira !== null)
    ? products.reduce((sum, product) => sum + product.lineTotalNaira, 0)
    : null;
  return { products, totalNaira, discountApplied: false };
};

const prepareHandoff = async (ProductModel, args, messages) => {
  const items = await calculateBundle(ProductModel, args.items);
  const lines = [
    "Steve Computer Warehouse enquiry",
    `Customer: ${args.customerName.trim() || "Not provided"}`,
    `Contact: ${args.customerContact.trim() || "Not provided"}`,
    `Location: ${args.location.trim() || "Not provided"}`,
    `Pickup/delivery preference: ${args.deliveryPreference.trim() || "Not provided"}`
  ];

  if (items.products.length) {
    lines.push("Requested products:");
    items.products.forEach((item) => {
      lines.push(item.found
        ? `- ${item.name} x${item.quantity} — ${item.unitPriceNaira === null ? "price not listed" : `₦${item.unitPriceNaira.toLocaleString("en-NG")} each`}; stock: ${item.stock}`
        : `- Product ${item.productId} — not found in current catalog`);
    });
    if (items.totalNaira !== null) lines.push(`Catalog total: ₦${items.totalNaira.toLocaleString("en-NG")} (no additional discount)`);
  }

  if (args.serviceNotes.trim()) lines.push(`Service request: ${args.serviceNotes.trim()}`);
  if (args.additionalNotes.trim()) lines.push(`Additional notes: ${args.additionalNotes.trim()}`);

  const context = messages
    .slice(-12)
    .map((message) => `${message.role === "assistant" ? "Assistant" : "Customer"}: ${message.content}`)
    .join("\n")
    .slice(-5000);
  if (context) lines.push(`Recent conversation:\n${context}`);

  return {
    prepared: true,
    message: lines.join("\n"),
    note: "The customer must choose and click a WhatsApp link to send this message."
  };
};

const executeSalesTool = async (name, args, { ProductModel = Product, messages = [] } = {}) => {
  switch (name) {
    case "search_products":
      return searchProducts(ProductModel, args.query);
    case "get_service_info":
      return getServiceInfo(args.service) || { error: "No service information is available for that service." };
    case "calculate_bundle":
      return calculateBundle(ProductModel, args.items);
    case "prepare_handoff":
      return prepareHandoff(ProductModel, args, messages);
    default:
      return { error: "Unknown tool." };
  }
};

const requestCompletion = async (apiKey, model, messages) => {
  const response = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    { model, messages, tools, tool_choice: "auto", temperature: 0.3, max_tokens: 500 },
    {
      timeout: 30000,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }
    }
  );
  return response.data.choices?.[0]?.message;
};

const getSalesAssistantReply = async (conversation, {
  apiKey,
  model = process.env.OPENAI_MODEL || "gpt-4o-mini",
  ProductModel = Product,
  completionRequest = requestCompletion
} = {}) => {
  if (!apiKey) {
    const error = new Error("The sales assistant is not configured.");
    error.status = 503;
    throw error;
  }

  const messages = [{ role: "system", content: instructions }, ...conversation];
  let handoff = null;
  for (let round = 0; round < 6; round += 1) {
    const assistantMessage = await completionRequest(apiKey, model, messages);
    if (!assistantMessage) throw new Error("The AI provider returned an empty response.");
    messages.push(assistantMessage);

    if (!assistantMessage.tool_calls?.length) {
      if (typeof assistantMessage.content !== "string" || !assistantMessage.content.trim()) {
        throw new Error("The AI provider returned an empty response.");
      }
      return { reply: assistantMessage.content.trim(), handoff };
    }

    for (const toolCall of assistantMessage.tool_calls) {
      let result;
      try {
        const args = JSON.parse(toolCall.function.arguments);
        result = await executeSalesTool(toolCall.function.name, args, { ProductModel, messages: conversation });
        if (toolCall.function.name === "prepare_handoff" && result.prepared) handoff = result.message;
      } catch (error) {
        result = { error: "That request could not be completed. Ask the customer for clarification or offer a human handoff." };
        console.error("Sales assistant tool failed", { tool: toolCall.function.name, code: error.code || error.name });
      }
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result)
      });
    }
  }

  throw new Error("The sales assistant reached its tool-call limit.");
};

module.exports = { executeSalesTool, getSalesAssistantReply, tools };
