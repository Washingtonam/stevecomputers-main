const mongoose = require("mongoose");

const storeSettingSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: "storefront" },
  whatsappPhone: { type: String, required: true, default: "2348129097599" },
  enableOrderInvoiceJpg: { type: Boolean, default: true },
  showPrices: { type: Boolean, default: true },
  showStockCount: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model("StoreSetting", storeSettingSchema);
