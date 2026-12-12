const mongoose = require("mongoose");

const inquirySchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true },
  customerEmail: { type: String, trim: true, default: "" },
  customerPhone: { type: String, trim: true, default: "" },
  type: { type: String, enum: ["message", "price-check", "service"], default: "message" },
  message: { type: String, required: true, trim: true },
  customerAccessHash: { type: String, required: true, select: false },
  assignedAgents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Agent" }],
  replies: [{
    agent: { type: mongoose.Schema.Types.ObjectId, ref: "Agent", default: null },
    senderType: { type: String, enum: ["team", "customer"], default: "team" },
    senderName: { type: String, required: true },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now }
  }],
  status: { type: String, enum: ["new", "responded"], default: "new" }
}, { timestamps: true });

module.exports = mongoose.model("Inquiry", inquirySchema);
