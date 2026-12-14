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
const serviceIds = serviceKeywords.map(({ id }) => id);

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

const findService = (text, enabledServices = serviceIds) => {
  const normalized = text.toLowerCase();
  return serviceKeywords.find(({ id, keywords }) =>
    enabledServices.includes(id) && keywords.some((keyword) => normalized.includes(keyword))
  )?.id || "";
};

const extractQuantity = (text) => {
  const value = String(text || "").toLowerCase();
  const patterns = [
    /^\s*(\d{1,3})\s*$/,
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
  const explicitRequest = /\b(ready to buy|i want to (?:buy|purchase|take)|i(?:'ll| will)?\s+(?:buy|purchase|take)|place (?:an )?order|order (?:it|this|that)|book (?:it|a|an|the|pos|cctv|repair|training)|go ahead|proceed|whatsapp)\b/i.test(text)
    || /\b(?:talk|speak)\s+to\s+(?:(?:a|an)\s+)?(?:person|human|agent|team|sales assistant|madam steve|mr\.? paul|mr\.? washington|jerry)\b/i.test(text)
    || /\bconnect(?: me)?(?: to)?\s+(?:(?:a|an)\s+)?(?:person|human|agent|team|sales assistant|madam steve|mr\.? paul|mr\.? washington|jerry)\b/i.test(text);
  const previousAssistant = [...conversation].reverse().find((message) => message.role === "assistant")?.content || "";
  const confirmation = /^(yes|yeah|yep|sure|please do|do that|okay|ok)[!. ]*$/i.test(text.trim())
    && /(prepare a WhatsApp summary|sales assistant|WhatsApp contact)/i.test(previousAssistant);
  return explicitRequest || confirmation;
};
const isAgentHandoffRequest = (text) => /\b(agent|agents|sales assistant|human|representative|rep|talk to someone|speak (?:to|with)|chat with (?:a person|someone)|customer care|support|talk to (?:the )?team|speak to (?:the )?team|madam steve|mr\.?\s*paul|mr\.?\s*washington|jerry)\b/i.test(text);
const isGreeting = (text) => /^(hi|hello|hey|good morning|good afternoon|good evening)[!. ]*$/i.test(text.trim());
const isAvailabilityRequest = (text) => /\b(available|availability|in stock|stock|inventory)\b/i.test(text);
const isBundleRequest = (text) => /\b(bundle|bundles|combo|combination)\b/i.test(text);
const isDeliveryRequest = (text) => /\b(delivery|deliver|pickup|pick up)\b/i.test(text);
const isSpecificCatalogQuery = (text) => {
  const nonProductTerms = new Set([
    "anything", "ask", "asking", "assist", "assistance", "find", "help", "info",
    "information", "know", "more", "need", "price", "prices", "product", "products",
    "quote", "something", "tell", "want"
  ]);
  return tokenize(text).some((term) => !nonProductTerms.has(term));
};
const extractCatalogQuery = (text) => String(text || "")
  .trim()
  .replace(/^(?:(?:do you have|have you got|i(?:'m| am) looking for|looking for|i need|i want|can you get|can i get|please (?:check|find|get)|check for|find me)\s+)/i, "")
  .replace(/\s+(?:price|pricing|availability|available|in stock|stock|please|thanks)\??$/i, "")
  .replace(/[?.!,]+$/, "")
  .trim()
  .replace(/^["']+|["']+$/g, "")
  .slice(0, 120);
const isLoanRequest = (text) => /\b(loan|finance|financing|installments?|repayment|monthly payments?|qualif(?:y|ication)|borrow|credit)\b/i.test(text);
const hasLoanProgress = (text) => /\d/.test(text)
  || /\b(one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|naira)\b/i.test(text)
  || /\b(calculated|calculation (?:is )?complete|finished calculating|done calculating|ready(?: to proceed)?|go ahead|proceed|that(?:'s| is) (?:my )?budget|i can afford|let(?:'s| us) do it)\b/i.test(text);

const describeProducts = (products, settings = {}, availabilityRequested = false) => products.map((product, index) => {
  const number = products.length > 1 ? `${index + 1}. ` : "";
  const price = settings.showPrices === false
    ? "Price available on request / via agent"
    : product.unitPriceNaira === null ? "price not listed" : `${formatNaira(product.unitPriceNaira)} each`;
  const stock = settings.showStockCount
    ? product.stock > 0 ? `${product.stock} in stock` : "out of stock"
    : availabilityRequested ? product.stock > 0 ? "available" : "currently out of stock" : "";
  return `${number}${product.name} — ${price}${stock ? `; ${stock}` : ""}`;
}).join("\n");

const formatWhatsAppMessage = ({
  items = [],
  serviceInfo = null,
  unmatchedQuery = "",
  loanRequest = false,
  conversation = [],
  settings = {},
  requestNote = ""
}) => {
  const budgetNotes = loanRequest
    ? getRecentCustomerMessages(conversation)
      .filter((message) => /\b(loan|finance|budget|upfront|repayment|installment|monthly|afford|calculated|ready|naira)\b|\d/i.test(message.content))
      .slice(-3)
      .map((message) => message.content.replace(/\s+/g, " ").trim())
      .join("; ")
      .slice(0, 400)
    : "";
  const requestedProducts = items.flatMap((item) => {
    const quantity = Number(item.quantity) || 1;
    const line = [
      `- Looking for: ${String(item.name || "product").slice(0, 120)}`,
      `- Quantity: ${quantity}`
    ];
    if (settings.showPrices !== false && Number.isFinite(item.unitPriceNaira) && item.unitPriceNaira > 0) {
      const lineTotal = item.unitPriceNaira * quantity;
      line.push(`- Price: ${formatNaira(item.unitPriceNaira)} each${quantity > 1 ? ` (total ${formatNaira(lineTotal)})` : ""}`);
    }
    return line;
  });
  const context = [
    ...(unmatchedQuery ? [`- Also looking for: ${unmatchedQuery}`] : []),
    ...requestedProducts,
    ...(serviceInfo ? [`- Service: ${serviceInfo.name}`] : []),
    ...(budgetNotes ? [`- Budget / plan: ${budgetNotes}`] : []),
    ...(requestNote ? [`- Request: ${requestNote.slice(0, 300)}`] : [])
  ];

  const template = String(settings.salesAssistantHandoffTemplate || "").trim();
  if (template) {
    const populatedContext = context.length
      ? context.join("\n")
      : "- Please help check availability and prices.";
    return template.replace(/\{context\}/g, populatedContext)
      .replace(/\n[ \t]*\n(?:[ \t]*\n)*/g, "\n")
      .trim()
      .slice(0, 900);
  }
  if (
    unmatchedQuery
    && !requestedProducts.length
    && !serviceInfo
    && !budgetNotes
    && !requestNote
    && settings.salesAssistantProductsEnabled === false
  ) {
    return `Hello Steve Computer Warehouse, I'm looking for "${unmatchedQuery}". Could you check availability, pricing, or sourcing options for me?`;
  }
  if (unmatchedQuery && !requestedProducts.length && !serviceInfo && !budgetNotes && !requestNote) {
    return `Hello Steve Computer Warehouse, I'm looking for "${unmatchedQuery}" (not listed in the catalog). Could you check availability, pricing, or sourcing options for me?`;
  }
  if (!context.length) {
    return "Hello Steve Computer Warehouse, I'd like help checking availability and prices with your team.";
  }
  return `Hello Steve Computer Warehouse, could you help with this request?\n${context.join("\n")}\nPlease check availability and the next steps for me.`.slice(0, 900);
};

const buildHandoff = (items, conversation, serviceInfo, {
  loanRequest = false,
  unmatchedQuery = "",
  settings = {},
  requestNote = ""
} = {}) => formatWhatsAppMessage({
  items,
  conversation,
  serviceInfo,
  loanRequest,
  unmatchedQuery,
  settings,
  requestNote
});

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

const buildSalesAssistantReply = async (conversation, {
  ProductModel = Product,
  items = [],
  lastOptions = {},
  settings = {}
} = {}) => {
  const chatSettings = {
    showPrices: settings.showPrices !== false,
    showStockCount: settings.showStockCount === true
  };
  const customerMessages = getRecentCustomerMessages(conversation);
  const latestMessage = customerMessages[customerMessages.length - 1]?.content || "";
  if (!latestMessage) throw new Error("A customer message is required.");

  const enabledServices = Array.isArray(settings.salesAssistantServices)
    ? settings.salesAssistantServices
    : serviceIds;
  const currentItems = settings.salesAssistantProductsEnabled === false
    ? []
    : await loadContextItems(ProductModel, items);
  const currentContext = currentItems.map(({ productId, quantity }) => ({ productId, quantity }));
  const loanRequest = customerMessages.slice(-4).some((message) => isLoanRequest(message.content));
  if (settings.salesAssistantEnabled === false) {
    return {
      mode: "SALES_ASSISTANT_PAUSED",
      reply: "Our automated sales assistant is paused right now. You can still send this request directly to our team using the options below.",
      handoff: formatWhatsAppMessage({
        conversation,
        settings,
        requestNote: latestMessage
      }),
      items: [],
      lastOptions: {}
    };
  }
  if (isAgentHandoffRequest(latestMessage)) {
    return {
      mode: "HOT_AGENT_HANDOFF",
      reply: "Here are our hot agents right now. Choose live chat or WhatsApp below; your item, quantity, and recent conversation will carry over.",
      handoff: buildHandoff(currentItems, conversation, null, { loanRequest, settings }),
      items: currentContext,
      lastOptions: {}
    };
  }

  const requestedServiceId = findService(latestMessage);
  if (requestedServiceId && !enabledServices.includes(requestedServiceId)) {
    const disabledService = getServiceInfo(requestedServiceId);
    return {
      mode: "SERVICE_TO_HOT_AGENTS",
      reply: `Our automated assistant doesn't currently provide ${disabledService.name} details. I’ll route your request to the team for help.`,
      handoff: buildHandoff([], conversation, disabledService, { settings, requestNote: latestMessage }),
      items: currentContext,
      lastOptions: {}
    };
  }

  const previousCustomerMessage = customerMessages[customerMessages.length - 2]?.content || "";
  const selectionMatch = latestMessage.trim().match(/^([1-6])[.)]?$/);
  const selectionOption = selectionMatch ? lastOptions[selectionMatch[1]] : null;
  const selectionProductId = selectionOption?.productId || "";
  const selectedProductRecord = selectionProductId && settings.salesAssistantProductsEnabled !== false
    ? await getProductById(ProductModel, selectionProductId)
    : null;
  const latestMatches = settings.salesAssistantProductsEnabled === false
    ? []
    : await searchProducts(ProductModel, latestMessage);
  const serviceMessage = findService(latestMessage)
    ? { content: latestMessage }
    : latestMatches.length
      ? null
      : [...customerMessages].reverse().find((message) => findService(message.content, enabledServices));
  const serviceId = serviceMessage ? findService(serviceMessage.content) : "";
  const serviceInfo = serviceId ? getServiceInfo(serviceId) : null;
  const handoffRequested = isHandoffRequest(latestMessage, conversation);
  const loanProgress = loanRequest && hasLoanProgress(latestMessage);
  if (
    latestMatches.length === 0
    && !findService(latestMessage)
    && !handoffRequested
    && !loanProgress
    && !isAvailabilityRequest(latestMessage)
    && !isBundleRequest(latestMessage)
    && !isDeliveryRequest(latestMessage)
    && extractQuantity(latestMessage) === null
    && !loanRequest
    && isSpecificCatalogQuery(latestMessage)
  ) {
    const unmatchedQuery = extractCatalogQuery(latestMessage);
    return {
      mode: "UNMATCHED_TO_HOT_AGENTS",
      reply: settings.salesAssistantProductsEnabled === false
        ? `The automated product catalog is paused, so I can’t check "${unmatchedQuery}" here. I’ll connect you with our hot agents to check availability, pricing, or sourcing.`
        : `I didn’t find a direct catalog listing or price for "${unmatchedQuery}" right now. I’ll connect you with our hot agents to check availability, pricing, or sourcing. Your exact model will be included in the message.`,
      handoff: buildHandoff(currentItems, conversation, null, {
        loanRequest,
        unmatchedQuery,
        settings
      }),
      items: currentContext,
      lastOptions: {}
    };
  }
  const previousMatches = latestMatches.length || settings.salesAssistantProductsEnabled === false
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

  if (selectedProductRecord) {
    const selectedProduct = {
      productId: String(selectedProductRecord._id),
      name: selectedProductRecord.name,
      unitPriceNaira: getUnitPrice(selectedProductRecord),
      stock: Math.max(0, Number(selectedProductRecord.stock) || 0),
      quantity: 1
    };
    const additiveRequest = /\b(add|also|plus|with|include|bundle|combo)\b/i.test(previousCustomerMessage);
    selectedItems = additiveRequest
      ? [...currentItems.filter((item) => item.productId !== selectedProduct.productId), selectedProduct]
      : [selectedProduct];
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

  if (selectionMatch && Object.keys(lastOptions).length > 0 && !selectionOption) {
    return {
      reply: `Please choose one of the listed numbers (1–${Object.keys(lastOptions).length}) or send the product name.`,
      handoff: null,
      items: context,
      lastOptions
    };
  }

  if (selectionOption && !selectedProductRecord) {
    return {
      reply: "That option is no longer in the catalog. Please send the product name and I’ll check the current options.",
      handoff: null,
      items: context,
      lastOptions: {}
    };
  }

  if (selectedProductRecord) {
    const selectedProduct = selectedItems.find((item) => item.productId === String(selectedProductRecord._id));
    const price = chatSettings.showPrices
      ? selectedProduct.unitPriceNaira === null ? " — price available on request / via agent" : ` (${formatNaira(selectedProduct.unitPriceNaira)})`
      : " — price available on request / via agent";
    return {
      reply: `Got it — ${selectedProduct.name}${price}. How many are you looking for? You can reach a hot agent using the actions below.`,
      handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
      items: context,
      lastOptions: {}
    };
  }

  if (isGreeting(latestMessage)) {
    return {
      reply: "Hi. What product or service do you need? Send the model or a short description and I’ll help you check it.",
      handoff: null,
      items: context,
      lastOptions: {}
    };
  }

  if (loanRequest && !loanProgress) {
    return {
      reply: "I can help get this ready for the team. What item or target budget are you considering, what upfront amount or repayment period works for you, and is it for personal, office, or POS/business use?",
      handoff: null,
      items: context,
      lastOptions: {}
    };
  }

  if (loanProgress) {
    const handoff = buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest: true, settings });
    return {
      reply: "Thanks — I’ve captured your loan/budget figures and context. I’ll route this to a sales assistant now so they can confirm suitable options and eligibility. Choose a WhatsApp contact below to send the summary.",
      handoff,
      items: context,
      lastOptions: {}
    };
  }

  if (serviceInfo && !handoffRequested) {
    let reply = buildServiceReply(serviceInfo, serviceId);
    if (!chatSettings.showPrices) {
      reply = reply.replace(/₦\s?[\d,]+(?:\.\d+)?/g, "Price available on request / via agent");
    }
    return {
      reply,
      handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
      items: context,
      lastOptions: {}
    };
  }

  const selectionAlreadyContainsMatch = currentItems.some((item) =>
    latestMatches.some((match) => match.productId === item.productId)
  );
  if (latestMatches.length > 1 && !selectionAlreadyContainsMatch && !serviceInfo) {
    return {
      reply: `Which one are you looking for?\n${describeProducts(latestMatches, chatSettings, isAvailabilityRequest(latestMessage))}\nReply with the number or model/name you want.`,
      handoff: null,
      items: context,
      lastOptions: Object.fromEntries(latestMatches.map((product, index) => [
        String(index + 1),
        { productId: product.productId, name: product.name }
      ]))
    };
  }

  if (handoffRequested) {
    const handoff = buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings });
    return {
      reply: loanRequest
        ? "Thanks — I’ve captured your loan/budget figures and context. I’ll route this to a sales assistant now so they can confirm suitable options and eligibility. Choose a WhatsApp contact below to send the summary."
        : "Okay. I’ve prepared your request with the product details and chat context. Choose a WhatsApp contact below to send it.",
      handoff,
      items: context,
      lastOptions: {}
    };
  }

  if (serviceInfo) {
    let reply = buildServiceReply(serviceInfo, serviceId);
    if (!chatSettings.showPrices) {
      reply = reply.replace(/₦\s?[\d,]+(?:\.\d+)?/g, "Price available on request / via agent");
    }
    return {
      reply,
      handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
      items: context,
      lastOptions: {}
    };
  }

  if (selectedItems.length && (isBundleRequest(latestMessage) || isDeliveryRequest(latestMessage))) {
    const asksBundle = isBundleRequest(latestMessage);
    const asksDelivery = isDeliveryRequest(latestMessage);
    const reply = asksBundle && asksDelivery
      ? "I can check both. Which area should we deliver to, and what other item would you like included in the bundle?"
      : asksDelivery
        ? "I can check delivery for this item. Which city or area should we deliver to?"
        : "I can check a bundle with this item. What else would you like included?";
    return {
      reply,
      handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
      items: context,
      lastOptions: {}
    };
  }

  if (selectedItems.length > 1) {
    const lines = describeProducts(selectedItems, chatSettings, isAvailabilityRequest(latestMessage));
    const total = !chatSettings.showPrices || currentBundle.totalNaira === null
      ? ""
      : `\nTotal: ${formatNaira(currentBundle.totalNaira)} (no bundle discount applied).`;
    return {
      reply: `${lines}${total}\nWould you like to adjust quantities or have the team arrange this bundle?`,
      handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
      items: context,
      lastOptions: {}
    };
  }

  if (selectedItems.length === 1) {
    const product = selectedItems[0];
    if (product.unitPriceNaira === null) {
      return {
        reply: chatSettings.showPrices
          ? `I found ${product.name} in the catalog, but there’s no listed price right now. Our hot agents can confirm pricing and availability using the actions below.`
          : `I found ${product.name} in the catalog. Price is available on request; our hot agents can confirm pricing and availability using the actions below.`,
        handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
        items: context,
        lastOptions: {}
      };
    }

    const total = formatNaira(product.unitPriceNaira * product.quantity);
    const stockNote = chatSettings.showStockCount || isAvailabilityRequest(latestMessage)
      ? chatSettings.showStockCount
        ? product.stock === 0 ? "It’s currently out of stock." : `The catalog shows ${product.stock} in stock.`
        : product.stock === 0 ? "It’s currently listed as out of stock." : "It’s currently listed as available."
      : "";
    const priceText = chatSettings.showPrices
      ? product.quantity > 1
        ? `${product.quantity} × ${formatNaira(product.unitPriceNaira)} each = ${total}. `
        : `${formatNaira(product.unitPriceNaira)} each. `
      : "Price available on request / via agent. ";
    return {
      reply: `${product.name} — ${priceText}${stockNote ? `${stockNote} ` : ""}${product.quantity > 1 ? "Ready to order? The hot-agent actions are below." : "How many are you looking for? The hot-agent actions are below."}`,
      handoff: buildHandoff(selectedItems, conversation, serviceInfo, { loanRequest, settings }),
      items: context,
      lastOptions: {}
    };
  }

  if (/\b(delivery|deliver|pickup|pick up)\b/i.test(latestMessage)) {
    return {
      reply: "Delivery and pickup options depend on your area. Which city or area are you in? I can include it in a WhatsApp request for the team to confirm.",
      handoff: null,
      items: context,
      lastOptions: {}
    };
  }

  if (isGreeting(latestMessage) || /^(thanks|thank you|okay|ok)[!. ]*$/i.test(latestMessage.trim())) {
    return { reply: "No problem. What product or service should I check for you?", handoff: null, items: context, lastOptions: {} };
  }

  return {
    reply: "Which product or service are you looking for? Send the model name if you know it. For example, if it’s a cartridge, tell me the printer model or cartridge code.",
    handoff: null,
    items: context,
    lastOptions: {}
  };
};

const applyAssistantTone = (reply, tone) => tone === "professional"
  ? reply
    .replace(/\bHi\./g, "Hello.")
    .replace(/\bGot it —/g, "Understood —")
    .replace(/\bI’ll\b/g, "I will")
    .replace(/\bI’ve\b/g, "I have")
    .replace(/\bIt’s\b/g, "It is")
  : reply;

const getSalesAssistantReply = async (conversation, options = {}) => {
  const result = await buildSalesAssistantReply(conversation, options);
  return {
    ...result,
    reply: applyAssistantTone(result.reply, options.settings?.salesAssistantTone)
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

module.exports = {
  calculateBundle,
  executeSalesTool,
  formatWhatsAppMessage,
  getSalesAssistantReply,
  searchProducts
};
