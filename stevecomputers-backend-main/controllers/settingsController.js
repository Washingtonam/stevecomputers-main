const StoreSetting = require("../models/StoreSetting");
const { DEFAULT_WHATSAPP_PHONE, normalizeWhatsAppPhone } = require("../utils/whatsappPhone");

exports.getPublicSettings = async (req, res) => {
  try {
    const settings = await StoreSetting.findOne({ key: "storefront" }).select("whatsappPhone enableOrderInvoiceJpg");
    res.json({
      whatsappPhone: settings?.whatsappPhone || DEFAULT_WHATSAPP_PHONE,
      enableOrderInvoiceJpg: settings?.enableOrderInvoiceJpg ?? true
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
    if (!Object.keys(updates).length) return res.status(400).json({ message: "No settings provided" });

    const settings = await StoreSetting.findOneAndUpdate(
      { key: "storefront" },
      { $set: updates },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).select("whatsappPhone enableOrderInvoiceJpg");

    res.json({
      whatsappPhone: settings.whatsappPhone,
      enableOrderInvoiceJpg: settings.enableOrderInvoiceJpg
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
