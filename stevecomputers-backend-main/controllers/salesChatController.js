const { getSalesAssistantReply } = require("../services/salesAssistantService");

exports.chat = async (req, res) => {
  const { messages, items = [] } = req.body || {};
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

  try {
    const result = await getSalesAssistantReply(messages, { items });
    res.json(result);
  } catch (error) {
    console.error("Sales assistant request failed", { code: error.code || error.name });
    res.status(503).json({ message: "The sales assistant is temporarily unavailable. Please try again or contact the team on WhatsApp." });
  }
};
