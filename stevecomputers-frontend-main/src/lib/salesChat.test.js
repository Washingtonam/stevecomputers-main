import test from "node:test";
import assert from "node:assert/strict";
import {
  availableAgentsFirst,
  buildWhatsAppUrl,
  toWhatsAppDigits
} from "./salesChat.js";

test("puts online hot agents before other online agents", () => {
  const agents = [
    { name: "Zed", isActive: true, isOnline: true, isHot: false },
    { name: "Away", isActive: true, isOnline: false, isHot: true },
    { name: "Amy", isActive: true, isOnline: true, isHot: true }
  ];
  assert.deepEqual(availableAgentsFirst(agents).map((agent) => agent.name), ["Amy", "Zed"]);
});

test("normalizes Nigerian contact numbers and encodes a full handoff summary", () => {
  const summary = "Customer: Ada\nProduct: Printer ×2\nTotal: ₦125,000";
  assert.equal(toWhatsAppDigits("08012345678"), "2348012345678");
  assert.equal(toWhatsAppDigits("+234 812 909 7599"), "2348129097599");
  assert.equal(toWhatsAppDigits("not a phone"), "");
  assert.equal(
    buildWhatsAppUrl("08012345678", summary),
    `https://wa.me/2348012345678?text=${encodeURIComponent(summary)}`
  );
  assert.equal(buildWhatsAppUrl("", summary), "");
});
