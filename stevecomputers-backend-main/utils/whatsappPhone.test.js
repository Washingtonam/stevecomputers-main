const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeWhatsAppPhone } = require("./whatsappPhone");

test("normalizes international phone punctuation to WhatsApp digits", () => {
  assert.equal(normalizeWhatsAppPhone("+234 (812) 909-7599"), "2348129097599");
  assert.equal(normalizeWhatsAppPhone("08129097599"), "2348129097599");
});

test("rejects malformed or out-of-range phone numbers", () => {
  assert.equal(normalizeWhatsAppPhone("call 2348129097599"), null);
  assert.equal(normalizeWhatsAppPhone("1234567"), null);
  assert.equal(normalizeWhatsAppPhone("1234567890123456"), null);
});
