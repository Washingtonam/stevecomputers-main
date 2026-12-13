import test from "node:test";
import assert from "node:assert/strict";
import { availableAgentsFirst, buildSalesMessage, buildWhatsAppUrl, toWhatsAppDigits } from "./salesChat.js";

test("puts online hot agents before other online agents", () => {
  const agents = [
    { name: "Zed", isActive: true, isOnline: true, isHot: false },
    { name: "Away", isActive: true, isOnline: false, isHot: true },
    { name: "Amy", isActive: true, isOnline: true, isHot: true }
  ];
  assert.deepEqual(availableAgentsFirst(agents).map((agent) => agent.name), ["Amy", "Zed"]);
});

test("formats a sales summary and encodes it in a WhatsApp link", () => {
  const message = buildSalesMessage({
    product: "Laptop",
    quantity: "2",
    needs: "For school",
    location: "Lagos",
    customerName: "Ada",
    customerPhone: "08012345678"
  }, "Hot agent");
  assert.match(message, /Product: Laptop/);
  assert.match(message, /Hello Hot agent/);
  assert.equal(toWhatsAppDigits("08012345678"), "2348012345678");
  assert.match(buildWhatsAppUrl("+234 812 909 7599", message), /^https:\/\/wa\.me\/2348129097599\?text=/);
  assert.equal(buildWhatsAppUrl("", message), "");
});
