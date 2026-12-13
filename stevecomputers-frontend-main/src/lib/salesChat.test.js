import test from "node:test";
import assert from "node:assert/strict";
import {
  availableAgentsFirst,
  buildAgentReplyDraft,
  buildSalesMessage,
  buildWhatsAppUrl,
  detectBusinessTopic,
  getSalesSuggestions,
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

test("keeps the handoff summary focused when no contact phone is needed", () => {
  const message = buildSalesMessage({
    product: "Laptop",
    quantity: "1",
    needs: "For school",
    location: "",
    customerName: ""
  }, "Madam Steve");

  assert.doesNotMatch(message, /Phone:/);
  assert.match(message, /What I need: For school/);
});

test("suggests topic-specific prompts and labels supplied prices as examples", () => {
  const suggestions = getSalesSuggestions("Do you have HP 106A toner?");

  assert.equal(suggestions.detectedTopic, "toner");
  assert.equal(suggestions.suggestedPrompts.length, 4);
  assert.equal(suggestions.lastQuotedOffer.label, "HP 106A toner");
  assert.equal(suggestions.lastQuotedOffer.price, 24000);
  assert.equal(suggestions.lastQuotedOffer.source, "example");
  assert.match(suggestions.autofillDraft, /confirm current stock and price/);
  assert.equal(detectBusinessTopic("I need a laptop for my purpose").id, "laptop");
});

test("prefers matching catalog offers over example prices", () => {
  const suggestions = getSalesSuggestions("HP 106A", [
    { name: "HP 106A toner cartridge", category: "Toner", price: 25000 }
  ]);

  assert.deepEqual(suggestions.lastQuotedOffer, {
    label: "HP 106A toner cartridge",
    price: 25000,
    source: "catalog"
  });
  assert.match(suggestions.suggestedPrompts[0], /HP 106A toner cartridge/);
});

test("provides general prompts and preserves handoff session context", () => {
  const suggestions = getSalesSuggestions("");
  const message = buildSalesMessage({
    product: "CCTV",
    quantity: "1",
    needs: "Install at my shop",
    location: "Benin City",
    customerName: "Ada",
    customerPhone: "08012345678"
  }, "Madam Steve", {
    ...suggestions,
    sessionId: "sales-123",
    activeAgent: "Madam Steve",
    detectedTopic: "cctv",
    selectedPrompt: "Book a CCTV site assessment"
  });

  assert.equal(suggestions.suggestedPrompts.length, 4);
  assert.match(message, /Session ID: sales-123/);
  assert.match(message, /Active agent: Madam Steve/);
  assert.match(message, /Customer interest: cctv/);
  assert.match(message, /Suggested agent reply draft:\n1\. Acknowledge:/);
  assert.match(message, /2\. Offer \/ detail: I’ll check the service quote and booking options/);
  assert.match(message, /3\. Next action: Reply here with your location, device\/model, and preferred timing/);
  assert.match(buildAgentReplyDraft({ customerName: "Ada", product: "laptop" }, {}), /1\. Acknowledge: Hi Ada/);
});
