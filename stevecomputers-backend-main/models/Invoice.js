const mongoose = require("mongoose");

const invoiceItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true, maxlength: 240 },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 }
}, { _id: true });

const companyAccountSchema = new mongoose.Schema({
  bankName: { type: String, trim: true, default: "" },
  accountName: { type: String, trim: true, default: "" },
  accountNumber: { type: String, trim: true, default: "" }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  customerName: { type: String, required: true, trim: true },
  customerEmail: { type: String, trim: true, lowercase: true, default: "" },
  customerPhone: { type: String, trim: true, default: "" },
  items: { type: [invoiceItemSchema], validate: [(items) => items.length > 0, "Add at least one invoice item"] },
  subtotal: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  companyAccount: { type: companyAccountSchema, default: () => ({}) },
  status: { type: String, enum: ["draft", "sent", "paid", "void"], default: "draft" },
  notes: { type: String, trim: true, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

module.exports = mongoose.model("Invoice", invoiceSchema);
