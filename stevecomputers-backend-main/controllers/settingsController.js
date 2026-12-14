const StoreSetting = require("../models/StoreSetting");
const Agent = require("../models/Agent");
const { DEFAULT_WHATSAPP_PHONE, normalizeWhatsAppPhone } = require("../utils/whatsappPhone");
const { getServiceInfo } = require("../services/salesAssistantCatalog");

const serviceIds = ["pos", "cctv", "repairs", "training"];
const settingsFields = [
  "whatsappPhone",
  "enableOrderInvoiceJpg",
  "showPrices",
  "showStockCount",
  "salesAssistantEnabled",
  "salesAssistantProductsEnabled",
  "salesAssistantServices",
  "salesAssistantAgentIds",
  "salesAssistantWelcomeMessage",
  "salesAssistantTone",
  "salesAssistantHandoffTemplate",
  "salesAssistantUsageCount",
  "salesAssistantHandoffCount"
].join(" ");

const publicSettingsFields = settingsFields
  .split(" ")
  .filter((field) => !["salesAssistantUsageCount", "salesAssistantHandoffCount"].includes(field))
  .join(" ");

const serializeSettings = (settings, includeMetrics = false) => ({
  whatsappPhone: settings?.whatsappPhone || DEFAULT_WHATSAPP_PHONE,
  enableOrderInvoiceJpg: settings?.enableOrderInvoiceJpg ?? true,
  showPrices: settings?.showPrices ?? true,
  showStockCount: settings?.showStockCount ?? false,
  salesAssistantEnabled: settings?.salesAssistantEnabled ?? true,
  salesAssistantProductsEnabled: settings?.salesAssistantProductsEnabled ?? true,
  salesAssistantServices: settings?.salesAssistantServices ?? serviceIds,
  salesAssistantAgentIds: (settings?.salesAssistantAgentIds || []).map(String),
  salesAssistantWelcomeMessage: settings?.salesAssistantWelcomeMessage || "",
  salesAssistantTone: settings?.salesAssistantTone || "friendly",
  salesAssistantHandoffTemplate: settings?.salesAssistantHandoffTemplate || "",
  ...(includeMetrics ? {
    salesAssistantUsageCount: settings?.salesAssistantUsageCount || 0,
    salesAssistantHandoffCount: settings?.salesAssistantHandoffCount || 0
  } : {})
});

exports.getPublicSettings = async (req, res) => {
  try {
    const settings = await StoreSetting.findOne({ key: "storefront" })
      .select(publicSettingsFields);
    res.json(serializeSettings(settings));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAdminSettings = async (req, res) => {
  try {
    const [settings, agents] = await Promise.all([
      StoreSetting.findOne({ key: "storefront" }).select(settingsFields).lean(),
      Agent.find({ isActive: true }).select("name phone title isHot isOnline").sort({ isHot: -1, name: 1 }).lean()
    ]);
    res.json({
      ...serializeSettings(settings, true),
      agents: agents.map((agent) => ({ ...agent, _id: String(agent._id) })),
      services: serviceIds.map((id) => {
        const service = getServiceInfo(id);
        return { id, name: service.name };
      })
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
    for (const field of ["salesAssistantEnabled", "salesAssistantProductsEnabled"]) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (typeof req.body[field] !== "boolean") {
          return res.status(400).json({ message: `${field} must be true or false` });
        }
        updates[field] = req.body[field];
      }
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "salesAssistantServices")) {
      const services = req.body.salesAssistantServices;
      if (!Array.isArray(services) || services.some((service) => !serviceIds.includes(service))) {
        return res.status(400).json({ message: "Choose valid sales assistant services" });
      }
      updates.salesAssistantServices = [...new Set(services)];
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "salesAssistantAgentIds")) {
      const agentIds = req.body.salesAssistantAgentIds;
      if (!Array.isArray(agentIds) || !agentIds.length || agentIds.some((id) => typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id))) {
        return res.status(400).json({ message: "Select at least one valid sales assistant agent" });
      }
      if (new Set(agentIds).size !== agentIds.length) {
        return res.status(400).json({ message: "Sales assistant agents must be unique" });
      }
      const activeAgents = await Agent.find({ _id: { $in: agentIds }, isActive: true }).select("_id").lean();
      if (activeAgents.length !== agentIds.length) {
        return res.status(400).json({ message: "Every selected sales assistant agent must be active" });
      }
      updates.salesAssistantAgentIds = agentIds;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "salesAssistantWelcomeMessage")) {
      const message = req.body.salesAssistantWelcomeMessage;
      if (typeof message !== "string" || message.length > 300) {
        return res.status(400).json({ message: "The sales assistant welcome message must be 300 characters or fewer" });
      }
      updates.salesAssistantWelcomeMessage = message.trim();
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "salesAssistantTone")) {
      if (!["friendly", "professional"].includes(req.body.salesAssistantTone)) {
        return res.status(400).json({ message: "Choose a valid sales assistant tone" });
      }
      updates.salesAssistantTone = req.body.salesAssistantTone;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "salesAssistantHandoffTemplate")) {
      const template = req.body.salesAssistantHandoffTemplate;
      if (typeof template !== "string" || template.length > 900 || (template.trim() && !template.includes("{context}"))) {
        return res.status(400).json({ message: "The handoff template must be 900 characters or fewer and include {context} unless left blank" });
      }
      updates.salesAssistantHandoffTemplate = template.trim();
    }
    if (!Object.keys(updates).length) return res.status(400).json({ message: "No settings provided" });

    const settings = await StoreSetting.findOneAndUpdate(
      { key: "storefront" },
      { $set: updates },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    ).select(settingsFields);

    res.json(serializeSettings(settings, true));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
