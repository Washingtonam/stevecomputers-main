import test from "node:test";
import assert from "node:assert/strict";
import { buildInvoiceMessage, getInvoiceFilename } from "./orderInvoice.js";

test("builds an invoice summary for WhatsApp and email", () => {
  const message = buildInvoiceMessage({
    orderId: "SCW-42",
    createdAt: "2026-12-13T10:00:00.000Z",
    customerName: "Ada",
    user: { email: "ada@example.com", phone: "08012345678" },
    items: [{ product: { name: "Laptop" }, quantity: 2, price: 250000 }],
    deliveryFee: 5000,
    totalAmount: 505000,
    paymentMethod: "online",
    status: "confirmed",
    companyAccount: {
      bankName: "Example Bank",
      accountName: "Steve Warehouse",
      accountNumber: "0123456789"
    },
    deliveryMethod: "delivery",
    address: "Market Road",
    city: "Benin City",
    state: "Edo"
  });

  assert.match(message, /Invoice: SCW-42/);
  assert.match(message, /Laptop × 2: ₦500,000/);
  assert.match(message, /Delivery fee: ₦5,000/);
  assert.match(message, /Company bank account:\nBank: Example Bank\nAccount name: Steve Warehouse\nAccount number: 0123456789/);
  assert.match(message, /Total: ₦505,000/);
  assert.match(message, /ada@example\.com/);
});

test("uses a safe filename and avoids inventing missing item prices", () => {
  assert.equal(getInvoiceFilename("SCW/42 #1"), "invoice-SCW-42--1");
  assert.match(buildInvoiceMessage({
    orderId: "SCW-9",
    items: [{ product: { name: "Monitor" }, quantity: 1 }],
    totalAmount: 100000
  }), /Monitor × 1: included in order total/);
});
