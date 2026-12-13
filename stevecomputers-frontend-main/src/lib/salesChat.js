export const salesQuestions = [
  { key: "product", prompt: "Which product or service are you interested in?", placeholder: "Laptop, toner, POS setup, repair…" },
  { key: "needs", prompt: "What are you trying to achieve? Share the main use and budget for a product, or the device, issue, and urgency for a service.", placeholder: "Your goal, budget, or issue" },
  { key: "quantity", prompt: "How many items should we include? It defaults to one.", placeholder: "Quantity", type: "number", optional: true },
  { key: "location", prompt: "Which area should we deliver to or provide the service in?", placeholder: "City or area (optional)", optional: true },
  { key: "customerName", prompt: "What name should the agent use?", placeholder: "Name (optional)", optional: true }
];

export const SALES_SESSION_STORAGE_KEY = "steve-computers-sales-session";

export const businessDictionary = [
  {
    id: "toner",
    label: "printer toner",
    keywords: ["hp 106a", "106a", "hp 12a", "12a", "hp 305", "305 black", "toner", "ink"],
    prompts: [
      "Check stock and current price for HP toner",
      "Do you have HP 106A, HP 12A, or HP 305 Black?",
      "Help me choose the right toner for my printer"
    ],
    examples: [
      { match: ["hp 106a", "106a"], label: "HP 106A toner", price: 24000 },
      { match: ["hp 12a", "12a"], label: "HP 12A toner", price: 28000 },
      { match: ["hp 305", "305 black"], label: "HP 305 Black", price: 4000 }
    ]
  },
  {
    id: "storage",
    label: "storage",
    keywords: ["external hdd", "hard drive", "hdd", "hard disk"],
    prompts: [
      "Check stock and current price for an External HDD 1TB",
      "Which storage options do you recommend?",
      "Help me choose a drive for backup or work"
    ],
    examples: [{ match: ["external hdd", "hdd", "hard drive", "hard disk"], label: "External HDD 1TB", price: 52000 }]
  },
  {
    id: "accessory",
    label: "computer accessories",
    keywords: ["chromecast", "hdmi splitter", "gamepad", "accessory", "accessories"],
    prompts: [
      "Check stock and current price for Chromecast",
      "Do you have an HDMI splitter or gamepad?",
      "Show me available computer accessories"
    ],
    examples: [{ match: ["chromecast"], label: "Chromecast", price: 17000 }]
  },
  {
    id: "laptop",
    label: "laptop",
    keywords: ["hp laptop", "laptop", "notebook", "portable computer"],
    prompts: [
      "Show available HP laptops around ₦250,000",
      "Compare office and student laptops",
      "Recommend a laptop for my budget and main use"
    ]
  },
  {
    id: "desktop",
    label: "desktop computer",
    keywords: ["desktop", "desktop computer", "computer setup", "complete system"],
    prompts: [
      "I need a complete desktop setup with monitor",
      "Recommend a desktop for office or POS use",
      "Quote a desktop bundle with the accessories I need"
    ]
  },
  {
    id: "hp",
    label: "HP products",
    keywords: ["hp"],
    prompts: [
      "Show me available HP laptops and their prices",
      "Check stock and current price for HP toner",
      "Help me find the right HP product"
    ]
  },
  {
    id: "pos",
    label: "POS installation",
    keywords: ["pos", "pos installation", "point of sale"],
    prompts: [
      "I need POS installation for my business",
      "What details do you need to quote a POS setup?",
      "Help me book POS installation in my area"
    ]
  },
  {
    id: "cctv",
    label: "CCTV setup",
    keywords: ["cctv", "camera installation", "security camera"],
    prompts: [
      "I need CCTV setup for my home or business",
      "What details do you need to quote a CCTV installation?",
      "Help me book a CCTV site assessment"
    ]
  },
  {
    id: "repair",
    label: "device repair",
    keywords: ["repair", "broken", "not working", "fix", "service my device"],
    prompts: [
      "I need help repairing a laptop or computer",
      "My device is not working; can I get a repair quote?",
      "Book a device check and repair"
    ]
  },
  {
    id: "training",
    label: "computer training",
    keywords: ["training", "computer lessons", "learn computers"],
    prompts: [
      "I’m interested in computer training",
      "What training programs are available?",
      "Help me book a training session"
    ]
  }
];

const defaultPrompts = [
  "Show me available laptops for work or school",
  "Quote a complete desktop setup",
  "Check a product price or bundle",
  "Ask about a repair, POS, or CCTV service"
];

export const detectBusinessTopic = (text = "") => {
  const normalized = text.toLowerCase();
  const words = normalized.split(/[^a-z0-9]+/);
  return businessDictionary
    .flatMap((topic) => topic.keywords
      .filter((keyword) => keyword.includes(" ") ? normalized.includes(keyword) : words.includes(keyword))
      .map((keyword) => ({ topic, keyword })))
    .sort((first, second) => second.keyword.length - first.keyword.length)[0]?.topic || null;
};

const findCatalogOffer = (topic, input, products) => {
  if (!Array.isArray(products) || !products.length) return null;
  const searchTerms = [input.toLowerCase(), ...(topic?.keywords || [])].filter(Boolean);
  const product = products.filter((item) => {
    const searchable = `${item.name || ""} ${item.category || ""}`.toLowerCase();
    return searchTerms.some((term) => term && searchable.includes(term));
  }).sort((first, second) => Number(Boolean(second.isFeatured)) - Number(Boolean(first.isFeatured)))[0];
  if (!product) return null;
  const price = Number(product.discountPrice || product.price);
  return {
    label: product.name,
    price: Number.isFinite(price) && price > 0 ? price : null,
    source: "catalog"
  };
};

const findExampleOffer = (topic, input) => {
  const normalized = input.toLowerCase();
  const example = topic?.examples?.find((item) => item.match.some((term) => normalized.includes(term)));
  return example ? { label: example.label, price: example.price, source: "example" } : null;
};

export const getSalesSuggestions = (input = "", products = []) => {
  const topic = detectBusinessTopic(input);
  const offer = findCatalogOffer(topic, input, products) || findExampleOffer(topic, input);
  let prompts = topic ? [...topic.prompts] : [...defaultPrompts];

  if (offer) {
    const offerPrompt = `Check current stock and price for ${offer.label}`;
    prompts = [offerPrompt, ...prompts.filter((prompt) => prompt !== offerPrompt)];
  }

  return {
    detectedTopic: topic?.id || "",
    suggestedPrompts: prompts.slice(0, 4),
    autofillDraft: buildAutofillDraft(input, topic, offer),
    lastQuotedOffer: offer
  };
};

export const buildAutofillDraft = (input = "", topic = detectBusinessTopic(input), offer = null) => {
  const interest = topic?.label || "a computer product or service";
  const context = input.trim() && !topic ? ` My request is: ${input.trim()}.` : "";
  const offerText = offer ? ` I’m asking about ${offer.label}${offer.price ? ` at ${formatNaira(offer.price)}` : ""}; please confirm current stock and price.` : "";
  if (["pos", "cctv", "repair", "training"].includes(topic?.id)) {
    return `Hi, I’m interested in ${interest}.${context} Please share the next steps and quote. My location is [city], device/model is [model if relevant], and urgency is [when needed].`;
  }
  return `Hi, I’m interested in ${interest}.${context}${offerText} Please share the available options, specs, and delivery or Benin City pickup details.`;
};

const formatNaira = (price) => `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(price)}`;

export const createSalesSession = (initialProduct = "") => ({
  sessionId: `sales-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  activeAgent: "",
  detectedTopic: detectBusinessTopic(initialProduct)?.id || "",
  suggestedPrompts: [...defaultPrompts],
  autofillDraft: "",
  lastQuotedOffer: null,
  selectedPrompt: "",
  answers: {
    product: initialProduct,
    quantity: "1",
    needs: "",
    location: "",
    customerName: "",
    customerPhone: ""
  },
  step: 0,
  started: false
});

export const readSalesSession = (initialProduct = "") => {
  const freshSession = createSalesSession(initialProduct);
  if (typeof window === "undefined") return freshSession;

  try {
    const saved = window.sessionStorage.getItem(SALES_SESSION_STORAGE_KEY);
    if (!saved) return freshSession;
    const session = JSON.parse(saved);
    if (!session || typeof session !== "object" || !session.sessionId || !session.answers) return freshSession;
    return {
      ...freshSession,
      ...session,
      answers: { ...freshSession.answers, ...session.answers },
      step: Math.min(Math.max(Number(session.step) || 0, 0), salesQuestions.length),
      started: Boolean(session.started)
    };
  } catch (error) {
    console.error("Unable to read the saved sales chat session", error);
    return freshSession;
  }
};

export const saveSalesSession = (session) => {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SALES_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (error) {
    console.error("Unable to save the sales chat session", error);
  }
};

export const availableAgentsFirst = (agents) =>
  agents
    .filter((agent) => agent.isActive && agent.isOnline)
    .sort((first, second) => Number(second.isHot) - Number(first.isHot) || first.name.localeCompare(second.name));

export const buildAgentReplyDraft = (answers, session = {}) => {
  const interest = answers.product || "your request";
  const offer = session.lastQuotedOffer;
  const serviceNeeds = ["pos", "cctv", "repair", "training"].includes(session.detectedTopic);
  const offerDetail = offer
    ? `I’ll confirm current availability and price for ${offer.label}${offer.source === "catalog" && offer.price ? ` (listed at ${formatNaira(offer.price)})` : ""}.`
    : `I’ll confirm the current options, specs, availability, and price for ${interest}.`;
  const nextDetail = serviceNeeds
    ? "Reply here with your location, device/model, and preferred timing so I can arrange the next step."
    : "Reply here with your budget or preferred delivery/pickup option, and I’ll help with the next step.";

  return [
    `1. Acknowledge: Hi ${answers.customerName || "there"}, thanks for asking about ${interest}. We’d be happy to help.`,
    `2. Offer / detail: ${serviceNeeds ? "I’ll check the service quote and booking options." : offerDetail}`,
    `3. Next action: ${nextDetail}`
  ].join("\n");
};

export const buildSalesMessage = (answers, agentName, session = {}) => {
  const offer = session.lastQuotedOffer;
  const offerDescription = offer
    ? `${offer.label}${offer.price ? ` — ${formatNaira(offer.price)}` : ""}${offer.source === "example" ? " (example price; confirm current price and stock)" : " (confirm current availability)"}`
    : "Confirm current availability, specs, and price";
  return [
    `Hello${agentName ? ` ${agentName}` : ""}, I would like help with a purchase or service.`,
    `Session ID: ${session.sessionId || "new"}`,
    `Product: ${answers.product}`,
    `Quantity: ${answers.quantity}`,
    `What I need: ${answers.needs}`,
    `Delivery/service area: ${answers.location}`,
    `Name: ${answers.customerName}`,
    ...(answers.customerPhone ? [`Phone: ${answers.customerPhone}`] : []),
    `Active agent: ${session.activeAgent || agentName || "not selected"}`,
    `Customer interest: ${session.detectedTopic || answers.product || "general enquiry"}`,
    `Drafted or selected prompt: ${session.selectedPrompt || session.autofillDraft || "Customer request above"}`,
    `Relevant offer: ${offerDescription}`,
    "Recommended next action: confirm stock/specs or provide a service quote, then continue with the customer here.",
    `Suggested agent reply draft:\n${buildAgentReplyDraft(answers, session)}`,
    "Reply sequence: acknowledge and confirm availability/specs; present the matched offer or next step; offer the next action."
  ].join("\n");
};

export const toWhatsAppDigits = (phone) => {
  if (typeof phone !== "string" || !/^[+\d\s().-]+$/.test(phone.trim())) return "";
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `234${digits.slice(1)}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : "";
};

export const buildWhatsAppUrl = (phone, message) => {
  const digits = toWhatsAppDigits(phone);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : "";
};
