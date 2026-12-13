export const salesQuestions = [
  { key: "product", prompt: "Which product are you interested in?", placeholder: "Product name" },
  { key: "quantity", prompt: "How many would you like?", placeholder: "Quantity", type: "number" },
  { key: "needs", prompt: "What would you like to know or use it for?", placeholder: "Tell us what matters to you" },
  { key: "location", prompt: "Where should we deliver?", placeholder: "City and state" },
  { key: "customerName", prompt: "What name should the agent use?", placeholder: "Your name" },
  { key: "customerPhone", prompt: "What phone number can the agent reach you on?", placeholder: "Your phone number", type: "tel" }
];

export const availableAgentsFirst = (agents) =>
  agents
    .filter((agent) => agent.isActive && agent.isOnline)
    .sort((first, second) => Number(second.isHot) - Number(first.isHot) || first.name.localeCompare(second.name));

export const buildSalesMessage = (answers, agentName) => [
  `Hello${agentName ? ` ${agentName}` : ""}, I would like help with a purchase.`,
  `Product: ${answers.product}`,
  `Quantity: ${answers.quantity}`,
  `What I need: ${answers.needs}`,
  `Delivery area: ${answers.location}`,
  `Name: ${answers.customerName}`,
  `Phone: ${answers.customerPhone}`
].join("\n");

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
