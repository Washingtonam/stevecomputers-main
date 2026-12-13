const test = require("node:test");
const assert = require("node:assert/strict");
const { validateInvoiceInput, calculateInvoiceAmounts } = require("./invoiceInput");

const validInvoice = {
  customerName: "Ada",
  items: [{ description: "Laptop", quantity: 2, unitPrice: 250000 }],
  deliveryFee: 5000,
  companyAccount: { bankName: "Example Bank", accountName: "Steve Warehouse", accountNumber: "0123456789" }
};

test("validates invoice details and calculates totals from line items", () => {
  assert.equal(validateInvoiceInput(validInvoice), null);
  assert.deepEqual(calculateInvoiceAmounts(validInvoice.items, validInvoice.deliveryFee), {
    subtotal: 500000,
    deliveryFee: 5000,
    totalAmount: 505000
  });
});

test("rejects malformed, empty, and out-of-range invoice inputs", () => {
  assert.equal(validateInvoiceInput(null), "Invoice data is required");
  assert.equal(validateInvoiceInput({ ...validInvoice, items: [] }), "Add at least one invoice item");
  assert.equal(validateInvoiceInput({
    ...validInvoice,
    items: [{ description: "Laptop", quantity: 1.5, unitPrice: 200 }]
  }), "Item 1 quantity must be at least 1");
  assert.equal(validateInvoiceInput({
    ...validInvoice,
    items: [{ description: "Laptop", quantity: 1e20, unitPrice: 1e308 }]
  }), "Item 1 quantity must be at least 1");
  assert.equal(validateInvoiceInput({
    ...validInvoice,
    items: [{ description: "Laptop", quantity: 2, unitPrice: 1e308 }]
  }), "Item 1 total is too large");
  assert.equal(validateInvoiceInput({ ...validInvoice, status: "approved" }), "Invalid invoice status");
});
