const DEFAULT_WHATSAPP_PHONE = "2348129097599";

const normalizeWhatsAppPhone = (value) => {
  if (typeof value !== "string" || !/^[+\d\s().-]+$/.test(value.trim())) {
    return null;
  }

  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `234${digits.slice(1)}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
};

module.exports = { DEFAULT_WHATSAPP_PHONE, normalizeWhatsAppPhone };
