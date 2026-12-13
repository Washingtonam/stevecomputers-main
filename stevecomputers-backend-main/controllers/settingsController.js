const StoreSetting = require("../models/StoreSetting");
const { DEFAULT_WHATSAPP_PHONE, normalizeWhatsAppPhone } = require("../utils/whatsappPhone");

exports.getPublicSettings = async (req, res) => {
  try {
    const settings = await StoreSetting.findOne({ key: "storefront" }).select("whatsappPhone");
    res.json({ whatsappPhone: settings?.whatsappPhone || DEFAULT_WHATSAPP_PHONE });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const whatsappPhone = normalizeWhatsAppPhone(req.body.whatsappPhone);
    if (!whatsappPhone) {
      return res.status(400).json({ message: "Enter a valid WhatsApp number with 8 to 15 digits" });
    }

    const settings = await StoreSetting.findOneAndUpdate(
      { key: "storefront" },
      { $set: { whatsappPhone } },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).select("whatsappPhone");

    res.json({ whatsappPhone: settings.whatsappPhone });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
