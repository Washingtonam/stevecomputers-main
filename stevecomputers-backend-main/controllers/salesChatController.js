const { getSalesAssistantReply } = require("../services/salesAssistantService");
const StoreSetting = require("../models/StoreSetting");

exports.chat = async (req, res) => {
  const { messages, items = [], lastOptions = {} } = req.body || {};
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 20) {
    return res.status(400).json({ message: "Send between 1 and 20 chat messages." });
  }

  const validMessages = messages.every((message) =>
    message
    && ["user", "assistant"].includes(message.role)
    && typeof message.content === "string"
    && message.content.trim().length > 0
    && message.content.length <= (message.role === "user" ? 2000 : 4000)
  );
  if (!validMessages || messages[messages.length - 1].role !== "user") {
    return res.status(400).json({ message: "Chat messages must be non-empty user or assistant text, ending with a customer message." });
  }

  if (!Array.isArray(items) || items.length > 10 || items.some((item) =>
    !item
    || typeof item.productId !== "string"
    || !/^[a-f\d]{24}$/i.test(item.productId)
    || !Number.isInteger(item.quantity)
    || item.quantity < 1
    || item.quantity > 100
  )) {
    return res.status(400).json({ message: "The current product list is invalid." });
  }

  if (!lastOptions || typeof lastOptions !== "object" || Array.isArray(lastOptions)
    || Object.keys(lastOptions).length > 6
    || Object.entries(lastOptions).some(([number, option]) =>
      !/^[1-6]$/.test(number)
      || !option
      || typeof option.productId !== "string"
      || !/^[a-f\d]{24}$/i.test(option.productId)
      || typeof option.name !== "string"
      || !option.name.trim()
      || option.name.length > 240
    )) {
    return res.status(400).json({ message: "The current product options are invalid." });
  }

  try {
    const storedSettings = await StoreSetting.findOne({ key: "storefront" })
      .select("showPrices showStockCount salesAssistantEnabled salesAssistantProductsEnabled salesAssistantServices salesAssistantAgentIds salesAssistantWelcomeMessage salesAssistantTone salesAssistantHandoffTemplate")
      .lean();
    const result = await getSalesAssistantReply(messages, {
      items,
      lastOptions,
      settings: storedSettings || {}
    });
    const increments = { salesAssistantUsageCount: 1 };
    if (result.handoff) increments.salesAssistantHandoffCount = 1;
    await StoreSetting.findOneAndUpdate(
      { key: "storefront" },
      { $inc: increments },
      { upsert: true, setDefaultsOnInsert: true }
    );
    res.json(result);
  } catch (error) {
    console.error("Sales assistant request failed", { code: error.code || error.name });
    res.status(503).json({ message: "The sales assistant is temporarily unavailable. Please try again or contact the team on WhatsApp." });
  }
};
