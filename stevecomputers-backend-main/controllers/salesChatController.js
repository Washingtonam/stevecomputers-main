const { getSalesAssistantReply } = require("../services/salesAssistantService");

exports.chat = async (req, res) => {
  const { messages } = req.body || {};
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

  try {
    const result = await getSalesAssistantReply(messages, { apiKey: process.env.OPENAI_API_KEY });
    res.json(result);
  } catch (error) {
    if (error.status === 503) {
      return res.status(503).json({ message: "The sales assistant is temporarily unavailable. Please contact the team on WhatsApp." });
    }
    console.error("Sales assistant request failed", {
      status: error.response?.status,
      code: error.code || error.name
    });
    res.status(502).json({ message: "I couldn’t reach the sales assistant right now. Please try again or contact the team on WhatsApp." });
  }
};
