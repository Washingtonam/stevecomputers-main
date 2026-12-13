const Product = require("../models/Product");
const { getServiceInfo } = require("./salesAssistantCatalog");

const stopWords = new Set([
  "a", "about", "an", "and", "are", "as", "at", "available", "buy", "can", "check",
  "do", "does", "for", "get", "have", "hello", "help", "how", "i", "in", "is", "it",
  "looking", "me", "much", "need", "of", "on", "or", "please", "price", "prices",
  "product", "products", "quote", "show", "stock", "tell", "the", "there", "to", "want",
  "instead", "too",
  "what", "which", "with", "you", "your"
]);

const serviceKeywords = [
  { id: "pos", keywords: ["pos", "point of sale", "business management system", "business software"] },
  { id: "cctv", keywords: ["cctv", "camera installation", "security camera"] },
  { id: "repairs", keywords: ["repair", "repairs", "broken", "not working", "fix my", "servicing"] },
  { id: "training", keywords: ["training", "computer lessons", "learn computers"] }
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const formatNaira = (price) => `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(price)}`;

const tokenize = (value) => String(value || "")
  .toLowerCase()
  .split(/[^a-z0-9]+/)
  .filter((term) => term && !stopWords.has(term));

const getUnitPrice = (product) => {
  const discountedPrice = Number(product.discountPrice);
  const price = Number(product.price);
  return Number.isFinite(discountedPrice) && discountedPrice > 0
    ? discountedPrice
    : Number.isFinite(price) && price > 0 ? price : null;
};

const scoreProduct = (product, terms) => {
  const name = tokenize(product.name);
  const category = tokenize(product.category);
  const description = tokenize(product.description);
  return terms.reduce((score, term) => {
    if (name.includes(term)) return score + 4;
    if (category.includes(term)) return score + 2;
    if (description.includes(term)) return score + 1;
    return score;
  }, 0);
};

const searchProducts = async (ProductModel, query) => {
  const terms = [...new Set(tokenize(query))].slice(0, 10);
  if (!terms.length) return [];

  const products = await ProductModel.find({
    $or: terms.map((term) => {
      const matcher = new RegExp(escapeRegex(term), "i");
      return { $or: [{ name: matcher }, { category: matcher }, { description: matcher }] };
    })
  }).select("name category description price discountPrice stock").limit(30).lean();

  const scoredProducts = products
    .map((product) => ({ product, score: scoreProduct(product, terms) }))
    .filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score || first.product.name.localeCompare(second.product.name));
  const minimumScore = (scoredProducts[0]?.score || 0) * 0.65;

  return scoredProducts
    .filter(({ score }) => score >= minimumScore)
    .slice(0, 6)
    .map(({ product }) => ({
      productId: String(product._id),
      name: product.name,
      category: product.category || "",
      description: product.description || "",
      unitPriceNaira: getUnitPrice(product),
      stock: Math.max(0, Number(product.stock) || 0)
    }));
};

const getProductById = async (ProductModel, productId) => {
  if (!/^[a-f\d]{24}$/i.test(productId)) return null;
  return ProductModel.findById(productId);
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

  const totalNaira = products.length > 0
    && products.every((product) => product.found && product.lineTotalNaira !== null)
    ? products.reduce((sum, product) => sum + product.lineTotalNaira, 0)
    : null;
  return { products, totalNaira, discountApplied: false };
};

const getRecentCustomerMessages = (conversation) => conversation
  .filter((message) => message.role === "user")
  .slice(-8);

const findRecentProducts = async (ProductModel, customerMessages) => {
  for (let index = customerMessages.length - 1; index >= 0; index -= 1) {
    const matches = await searchProducts(ProductModel, customerMessages[index].content);
    if (matches.length) return matches;
  }
  return [];
};

const loadContextItems = async (ProductModel, items) => {
  if (!Array.isArray(items) || !items.length) return [];
  const bundle = await calculateBundle(ProductModel, items);
  return bundle.products
    .filter((item) => item.found)
    .map((item) => ({
      productId: item.productId,
      name: item.name,
      unitPriceNaira: item.unitPriceNaira,
      stock: item.stock,
      quantity: item.quantity
    }));
};

const findService = (text) => {
  const normalized = text.toLowerCase();
  return serviceKeywords.find(({ keywords }) => keywords.some((keyword) => normalized.includes(keyword)))?.id || "";
};

const extractQuantity = (text) => {
  const value = String(text || "").toLowerCase();
  const patterns = [
    /\b(\d{1,3})\s+instead(?:\s+of\s+\d{1,3})?\b/,
    /\b(?:qty|quantity|need|want|make it|change to|for)\s+(\d{1,3})\b/,
    /\b(\d{1,3})\s*(?:units?|pieces|pcs|items)\b/
  ];
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match) return Math.max(1, Number(match[1]));
  }

  const wordQuantity = value.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  if (!wordQuantity) return null;
  return ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(wordQuantity[1]) + 1;
};

const isHandoffRequest = (text, conversation) => {
  const explicitRequest = /\b(ready to buy|i want to (?:buy|purchase|take)|i(?:'ll| will)?\s+(?:buy|purchase|take)|place (?:an )?order|order (?:it|this|that)|book (?:it|a|an|the|pos|cctv|repair|training)|go ahead|proceed|talk to (?:a|an )?(?:person|human|agent|team)|speak to (?:a|an )?(?:person|human|agent|team)|connect (?:me )?(?:to )?(?:a|an )?(?:person|human|agent|team)|whatsapp)\b/i.test(text);
  const previousAssistant = [...conversation].reverse().find((message) => message.role === "assistant")?.content || "";
  const confirmation = /^(yes|yeah|yep|sure|please do|do that|okay|ok)[!. ]*$/i.test(text.trim())
    && /prepare a WhatsApp summary/i.test(previousAssistant);
  return explicitRequest || confirmation;
};
const isGreeting = (text) => /^(hi|hello|hey|good morning|good afternoon|good evening)[!. ]*$/i.test(text.trim());

const describeProducts = (products, quantity = 1) => products.map((product, index) => {
  const number = products.length > 1 ? `${index + 1}. ` : "";
  const price = product.unitPriceNaira === null ? "price not listed" : `${formatNaira(product.unitPriceNaira)} each`;
  const stock = product.stock > 0 ? `${product.stock} in catalog stock` : "currently out of stock";
  const itemQuantity = product.quantity || quantity;
  const total = product.unitPriceNaira === null ? "" : `; ${itemQuantity} total ${formatNaira(product.unitPriceNaira * itemQuantity)}`;
  return `${number}${product.name} — ${price}; ${stock}${total}`;
}).join("\n");

const buildHandoff = (items, conversation, serviceInfo) => {
  const lines = [
    "Hello Steve Computer Warehouse, please help with this request.",
    ...(items.length
      ? ["Requested products:", ...items.map((product) => {
        const price = product.unitPriceNaira === null ? "price not listed" : `${formatNaira(product.unitPriceNaira)} each`;
        const total = product.unitPriceNaira === null ? "" : `; line total: ${formatNaira(product.unitPriceNaira * product.quantity)}`;
        return `- ${product.name} x${product.quantity} — ${price}; catalog stock: ${product.stock}${total}`;
      })]
      : []),
    ...(serviceInfo ? [`Service: ${serviceInfo.name}`] : []),
    "Recent conversation:"
  ];

  conversation.slice(-12).forEach((message) => {
    const content = message.content.replace(/\s+/g, " ").slice(0, 240);
    lines.push(`${message.role === "user" ? "Customer" : "Assistant"}: ${content}`);
  });
  return lines.join("\n").slice(0, 2500);
};

const buildServiceReply = (serviceInfo, serviceId) => {
  const detail = serviceInfo.details.join(" ");
  const question = serviceId === "repairs"
    ? "What device/model and fault should we check?"
    : serviceId === "cctv"
      ? "Which area is the site in, and how many cameras do you need?"
      : serviceId === "training"
        ? "Which training do you need, and is it for one person or a group?"
        : "What type of business and which area should we cover?";
  return `${serviceInfo.name}: ${detail} ${question}`;
};

const getSalesAssistantReply = async (conversation, { ProductModel = Product, items = [] } = {}) => {
  const customerMessages = getRecentCustomerMessages(conversation);
  const latestMessage = customerMessages[customerMessages.length - 1]?.content || "";
  if (!latestMessage) throw new Error("A customer message is required.");

  const currentItems = await loadContextItems(ProductModel, items);
  const latestMatches = await searchProducts(ProductModel, latestMessage);
  const serviceMessage = findService(latestMessage)
    ? { content: latestMessage }
    : latestMatches.length
      ? null
      : [...customerMessages].reverse().find((message) => findService(message.content));
  const serviceId = serviceMessage ? findService(serviceMessage.content) : "";
  const serviceInfo = serviceId ? getServiceInfo(serviceId) : null;
  const previousMatches = latestMatches.length
    ? []
    : await findRecentProducts(ProductModel, customerMessages.slice(0, -1));
  let selectedItems = currentItems;
  const latestQuantity = extractQuantity(latestMessage);

  if (latestMatches.length === 1) {
    const additiveRequest = /\b(add|also|plus|with|include|bundle|combo|and|too)\b/i.test(latestMessage);
    selectedItems = additiveRequest
      ? [...currentItems.filter((item) => item.productId !== latestMatches[0].productId), {
        ...latestMatches[0],
        quantity: latestQuantity || 1
      }]
      : [{ ...latestMatches[0], quantity: latestQuantity || 1 }];
  } else if (latestMatches.length > 1) {
    selectedItems = currentItems;
  } else if (!selectedItems.length && previousMatches.length === 1) {
    selectedItems = [{ ...previousMatches[0], quantity: latestQuantity || 1 }];
  } else if (latestQuantity && selectedItems.length) {
    selectedItems = selectedItems.map((item) => ({ ...item, quantity: latestQuantity }));
  }

  const context = selectedItems.map(({ productId, quantity: itemQuantity }) => ({
    productId,
    quantity: itemQuantity
  }));
  const currentBundle = await calculateBundle(ProductModel, context);
  selectedItems = currentBundle.products
    .filter((item) => item.found)
    .map((item) => ({
      productId: item.productId,
      name: item.name,
      unitPriceNaira: item.unitPriceNaira,
      stock: item.stock,
      quantity: item.quantity
    }));
  const handoffRequested = isHandoffRequest(latestMessage, conversation);

  if (isGreeting(latestMessage)) {
    return {
      reply: "Hi. What product or service do you need? Send the model or a short description and I’ll check it.",
      handoff: null,
      items: context
    };
  }

  if (serviceInfo && !handoffRequested) {
    return { reply: buildServiceReply(serviceInfo, serviceId), handoff: null, items: context };
  }

  const selectionAlreadyContainsMatch = currentItems.some((item) =>
    latestMatches.some((match) => match.productId === item.productId)
  );
  if (latestMatches.length > 1 && !selectionAlreadyContainsMatch && !serviceInfo) {
    return {
      reply: `Which one are you looking for?\n${describeProducts(latestMatches, latestQuantity || 1)}\nReply with the model/name you want.`,
      handoff: null,
      items: context
    };
  }

  if (handoffRequested) {
    const handoff = buildHandoff(selectedItems, conversation, serviceInfo);
    return {
      reply: "Okay. I’ve prepared your request with the product details and chat context. Choose a WhatsApp contact below to send it.",
      handoff,
      items: context
    };
  }

  if (serviceInfo) {
    return { reply: buildServiceReply(serviceInfo, serviceId), handoff: null, items: context };
  }

  if (selectedItems.length > 1) {
    const lines = describeProducts(selectedItems);
    const total = currentBundle.totalNaira === null ? "" : `\nTotal: ${formatNaira(currentBundle.totalNaira)} (no bundle discount applied).`;
    return {
      reply: `${lines}${total}\nWant to add anything else, or should I prepare a WhatsApp summary?`,
      handoff: null,
      items: context
    };
  }

  if (selectedItems.length === 1) {
    const product = selectedItems[0];
    if (product.unitPriceNaira === null) {
      return {
        reply: `${product.name} is in the catalog, but its price isn’t listed. I can ask the team to confirm it. Want me to prepare a WhatsApp message?`,
        handoff: null,
        items: context
      };
    }

    const total = formatNaira(product.unitPriceNaira * product.quantity);
    const stockNote = product.stock === 0
      ? "It’s currently listed as out of stock."
      : product.quantity > product.stock
        ? `The catalog shows ${product.stock} in stock; the team should confirm the quantity.`
        : `The catalog shows ${product.stock} in stock.`;
    return {
      reply: `${product.name} is ${formatNaira(product.unitPriceNaira)} each. ${product.quantity > 1 ? `${product.quantity} comes to ${total}. ` : ""}${stockNote} Want another quantity, or should I prepare a WhatsApp summary?`,
      handoff: null,
      items: context
    };
  }

  if (/\b(delivery|deliver|pickup|pick up)\b/i.test(latestMessage)) {
    return {
      reply: "Delivery and pickup options depend on your area. Which city or area are you in? I can include it in a WhatsApp request for the team to confirm.",
      handoff: null,
      items: context
    };
  }

  if (isGreeting(latestMessage) || /^(thanks|thank you|okay|ok)[!. ]*$/i.test(latestMessage.trim())) {
    return { reply: "No problem. What product or service should I check for you?", handoff: null, items: context };
  }

  return {
    reply: "Which product or service are you looking for? Send the model name if you know it. For example, if it’s a cartridge, tell me the printer model or cartridge code.",
    handoff: null,
    items: context
  };
};

const executeSalesTool = async (name, args, { ProductModel = Product } = {}) => {
  switch (name) {
    case "search_products":
      return { products: await searchProducts(ProductModel, args.query) };
    case "get_service_info":
      return getServiceInfo(args.service) || { error: "No service information is available for that service." };
    case "calculate_bundle":
      return calculateBundle(ProductModel, args.items);
    default:
      return { error: "Unknown tool." };
  }
};

module.exports = { calculateBundle, executeSalesTool, getSalesAssistantReply, searchProducts };
