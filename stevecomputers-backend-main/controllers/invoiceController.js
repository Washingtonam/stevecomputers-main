const crypto = require("node:crypto");
const Invoice = require("../models/Invoice");
const Order = require("../models/Order");
const { validateInvoiceInput, calculateInvoiceAmounts } = require("../utils/invoiceInput");

const createInvoiceNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `INV-${date}-${suffix}`;
};

const applyInvoiceData = (invoice, input) => {
  const amounts = calculateInvoiceAmounts(input.items, input.deliveryFee);
  invoice.customerName = input.customerName.trim();
  invoice.customerEmail = (input.customerEmail || "").trim().toLowerCase();
  invoice.customerPhone = (input.customerPhone || "").trim();
  invoice.items = input.items.map((item) => ({
    description: item.description.trim(),
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice)
  }));
  invoice.subtotal = amounts.subtotal;
  invoice.deliveryFee = amounts.deliveryFee;
  invoice.totalAmount = amounts.totalAmount;
  invoice.companyAccount = {
    bankName: (input.companyAccount?.bankName || "").trim(),
    accountName: (input.companyAccount?.accountName || "").trim(),
    accountNumber: (input.companyAccount?.accountNumber || "").trim()
  };
  invoice.notes = (input.notes || "").trim();
  if (input.status) invoice.status = input.status;
};

exports.listInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find()
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });
    res.json(invoices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.listOrderInvoices = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email phone")
      .populate("items.product", "name")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createInvoice = async (req, res) => {
  try {
    const validationError = validateInvoiceInput(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    const invoice = new Invoice({
      invoiceNumber: createInvoiceNumber(),
      createdBy: req.user._id
    });
    applyInvoiceData(invoice, req.body);
    await invoice.save();
    await invoice.populate("createdBy", "name email");
    res.status(201).json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateInvoice = async (req, res) => {
  try {
    const validationError = validateInvoiceInput(req.body);
    if (validationError) return res.status(400).json({ message: validationError });

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    applyInvoiceData(invoice, req.body);
    await invoice.save();
    await invoice.populate("createdBy", "name email");
    res.json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id);
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    res.json({ message: "Invoice deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
