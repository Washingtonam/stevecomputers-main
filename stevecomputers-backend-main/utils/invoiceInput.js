const invoiceStatuses = ["draft", "sent", "paid", "void"];

const validateInvoiceInput = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "Invoice data is required";
  if (typeof input.customerName !== "string" || !input.customerName.trim()) return "Customer name is required";
  if (input.customerName.trim().length > 160) return "Customer name is too long";
  if (input.customerEmail !== undefined && typeof input.customerEmail !== "string") return "Customer email must be text";
  if (input.customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customerEmail.trim())) return "Enter a valid customer email";
  if (input.customerPhone !== undefined && typeof input.customerPhone !== "string") return "Customer phone must be text";
  if (!Array.isArray(input.items) || input.items.length === 0) return "Add at least one invoice item";
  if (input.items.length > 100) return "An invoice can contain at most 100 items";

  for (const [index, item] of input.items.entries()) {
    if (!item || typeof item.description !== "string" || !item.description.trim()) return `Item ${index + 1} needs a description`;
    if (item.description.trim().length > 240) return `Item ${index + 1} description is too long`;
    if (!Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1) return `Item ${index + 1} quantity must be at least 1`;
    if (item.unitPrice === "" || item.unitPrice === null || !Number.isFinite(Number(item.unitPrice)) || Number(item.unitPrice) < 0) return `Item ${index + 1} price must be zero or more`;
    if (!Number.isFinite(Number(item.quantity) * Number(item.unitPrice))) return `Item ${index + 1} total is too large`;
  }

  const deliveryFee = Number(input.deliveryFee || 0);
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) return "Delivery fee must be zero or more";
  const subtotal = input.items.reduce((total, item) => total + Number(item.quantity) * Number(item.unitPrice), 0);
  if (!Number.isFinite(subtotal + deliveryFee)) return "Invoice total is too large";
  if (input.status !== undefined && !invoiceStatuses.includes(input.status)) return "Invalid invoice status";
  if (input.notes !== undefined && (typeof input.notes !== "string" || input.notes.length > 2000)) return "Notes must be 2,000 characters or fewer";

  if (input.companyAccount !== undefined && (!input.companyAccount || typeof input.companyAccount !== "object" || Array.isArray(input.companyAccount))) {
    return "Company account details must be an object";
  }
  const companyAccount = input.companyAccount || {};
  for (const field of ["bankName", "accountName", "accountNumber"]) {
    if (companyAccount[field] !== undefined && typeof companyAccount[field] !== "string") {
      return `Company account ${field} must be text`;
    }
    if ((companyAccount[field] || "").length > 120) return `Company account ${field} is too long`;
  }
  return null;
};

const calculateInvoiceAmounts = (items, deliveryFee = 0) => {
  const subtotal = items.reduce((total, item) => total + Number(item.quantity) * Number(item.unitPrice), 0);
  const fee = Number(deliveryFee || 0);
  const totalAmount = subtotal + fee;
  if (!Number.isFinite(subtotal) || !Number.isFinite(totalAmount)) {
    throw new Error("Invoice total is too large");
  }
  return { subtotal, deliveryFee: fee, totalAmount };
};

module.exports = { validateInvoiceInput, calculateInvoiceAmounts, invoiceStatuses };
