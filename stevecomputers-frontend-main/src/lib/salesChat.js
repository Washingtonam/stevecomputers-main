export const TEAM_INQUIRY_PREFILL_KEY = "scw-team-inquiry-prefill";

export const availableAgentsFirst = (agents) =>
  agents
    .filter((agent) => agent.isActive && agent.isOnline)
    .sort((first, second) => Number(second.isHot) - Number(first.isHot) || first.name.localeCompare(second.name));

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

export const personalizeAgentMessage = (message, agentName) => {
  const content = String(message || "").trim();
  const request = content.replace(/^Hello Steve Computer Warehouse,\s*/i, "");
  return agentName
    ? `Hello ${agentName}, ${request || "I'd like help with this request."}`
    : content;
};
