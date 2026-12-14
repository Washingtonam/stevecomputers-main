const mongoose = require("mongoose");

const salesAssistantServices = ["pos", "cctv", "repairs", "training"];

const storeSettingSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: "storefront" },
  whatsappPhone: { type: String, required: true, default: "2348129097599" },
  enableOrderInvoiceJpg: { type: Boolean, default: true },
  showPrices: { type: Boolean, default: true },
  showStockCount: { type: Boolean, default: false },
  salesAssistantEnabled: { type: Boolean, default: true },
  salesAssistantProductsEnabled: { type: Boolean, default: true },
  salesAssistantServices: { type: [String], enum: salesAssistantServices, default: salesAssistantServices },
  salesAssistantAgentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Agent" }],
  salesAssistantWelcomeMessage: { type: String, trim: true, maxlength: 300, default: "" },
  salesAssistantTone: { type: String, enum: ["friendly", "professional"], default: "friendly" },
  salesAssistantHandoffTemplate: { type: String, trim: true, maxlength: 900, default: "" },
  salesAssistantUsageCount: { type: Number, min: 0, default: 0 },
  salesAssistantHandoffCount: { type: Number, min: 0, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model("StoreSetting", storeSettingSchema);
