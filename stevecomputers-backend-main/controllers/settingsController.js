const StoreSetting = require("../models/StoreSetting");
const { DEFAULT_WHATSAPP_PHONE, normalizeWhatsAppPhone } = require("../utils/whatsappPhone");

exports.getPublicSettings = async (req, res) => {
  try {
    const settings = await StoreSetting.findOne({ key: "storefront" })
      .select("whatsappPhone enableOrderInvoiceJpg showPrices showStockCount");
    res.json({
      whatsappPhone: settings?.whatsappPhone || DEFAULT_WHATSAPP_PHONE,
      enableOrderInvoiceJpg: settings?.enableOrderInvoiceJpg ?? true,
      showPrices: settings?.showPrices ?? true,
      showStockCount: settings?.showStockCount ?? false
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const updates = {};
    if (Object.prototype.hasOwnProperty.call(req.body, "whatsappPhone")) {
      const whatsappPhone = normalizeWhatsAppPhone(req.body.whatsappPhone);
      if (!whatsappPhone) {
        return res.status(400).json({ message: "Enter a valid WhatsApp number with 8 to 15 digits" });
      }
      updates.whatsappPhone = whatsappPhone;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "enableOrderInvoiceJpg")) {
      if (typeof req.body.enableOrderInvoiceJpg !== "boolean") {
        return res.status(400).json({ message: "enableOrderInvoiceJpg must be true or false" });
      }
      updates.enableOrderInvoiceJpg = req.body.enableOrderInvoiceJpg;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "showPrices")) {
      if (typeof req.body.showPrices !== "boolean") {
        return res.status(400).json({ message: "showPrices must be true or false" });
      }
      updates.showPrices = req.body.showPrices;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "showStockCount")) {
      if (typeof req.body.showStockCount !== "boolean") {
        return res.status(400).json({ message: "showStockCount must be true or false" });
      }
      updates.showStockCount = req.body.showStockCount;
    }
    if (!Object.keys(updates).length) return res.status(400).json({ message: "No settings provided" });

    const settings = await StoreSetting.findOneAndUpdate(
      { key: "storefront" },
      { $set: updates },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).select("whatsappPhone enableOrderInvoiceJpg showPrices showStockCount");

    res.json({
      whatsappPhone: settings.whatsappPhone,
      enableOrderInvoiceJpg: settings.enableOrderInvoiceJpg,
      showPrices: settings.showPrices ?? true,
      showStockCount: settings.showStockCount ?? false
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
