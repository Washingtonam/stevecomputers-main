const crypto = require("crypto");
const Agent = require("../models/Agent");
const Inquiry = require("../models/Inquiry");

const hashAccessToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const findCustomerInquiry = async (req, res) => {
  const token = req.get("X-Inquiry-Access-Token");
  if (!token || typeof token !== "string") {
    res.status(401).json({ message: "A valid conversation access token is required" });
    return null;
  }

  const inquiry = await Inquiry.findById(req.params.id).select("+customerAccessHash");
  if (!inquiry) {
    res.status(404).json({ message: "Conversation not found" });
    return null;
  }

  const expected = Buffer.from(inquiry.customerAccessHash, "hex");
  const supplied = Buffer.from(hashAccessToken(token), "hex");
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    res.status(403).json({ message: "Conversation access token is invalid" });
    return null;
  }
  return inquiry;
};

const serializePublicInquiry = (inquiry) => {
  const data = inquiry.toObject();
  delete data.customerAccessHash;
  return data;
};

exports.createInquiry = async (req, res) => {
  try {
    const { name, email = "", phone = "", type = "message", message } = req.body;
    if (typeof name !== "string" || !name.trim() || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "Your name and message are required" });
    }
    if (typeof email !== "string" || typeof phone !== "string") {
      return res.status(400).json({ message: "Email and phone must be text values" });
    }
    if (message.trim().length > 3000) {
      return res.status(400).json({ message: "Messages must be 3,000 characters or fewer" });
    }
    if (!["message", "price-check", "service"].includes(type)) {
      return res.status(400).json({ message: "Choose a valid enquiry type" });
    }

    const onlineAgents = await Agent.find({ isActive: true, isOnline: true }).select("_id");
    const accessToken = crypto.randomBytes(32).toString("hex");
    const inquiry = await Inquiry.create({
      customerName: name.trim(),
      customerEmail: email.trim(),
      customerPhone: phone.trim(),
      type,
      message: message.trim(),
      customerAccessHash: hashAccessToken(accessToken),
      assignedAgents: onlineAgents.map((agent) => agent._id)
    });

    res.status(201).json({
      message: onlineAgents.length
        ? "Your enquiry has been sent to the online team"
        : "Your enquiry has been saved. The team is away and will follow up.",
      inquiryId: inquiry._id,
      accessToken,
      routedTo: onlineAgents.length
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getCustomerInquiry = async (req, res) => {
  try {
    const inquiry = await findCustomerInquiry(req, res);
    if (!inquiry) return;
    await inquiry.populate("assignedAgents", "name isOnline");
    res.json(serializePublicInquiry(inquiry));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.replyAsCustomer = async (req, res) => {
  try {
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (!message) return res.status(400).json({ message: "A reply is required" });
    if (message.length > 3000) return res.status(400).json({ message: "Replies must be 3,000 characters or fewer" });

    const inquiry = await findCustomerInquiry(req, res);
    if (!inquiry) return;
    inquiry.replies.push({ senderType: "customer", senderName: inquiry.customerName, message });
    inquiry.status = "new";
    await inquiry.save();
    await inquiry.populate("assignedAgents", "name isOnline");
    res.json(serializePublicInquiry(inquiry));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getInbox = async (req, res) => {
  try {
    let query = {};
    if (req.user.role === "agent") {
      const agent = await Agent.findOne({ user: req.user._id, isActive: true });
      if (!agent) return res.status(403).json({ message: "No active agent profile is linked to this account" });
      query = { assignedAgents: agent._id };
    }

    const inquiries = await Inquiry.find(query)
      .populate("assignedAgents", "name isOnline")
      .sort({ updatedAt: -1 })
      .limit(100);
    res.json(inquiries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.replyToInquiry = async (req, res) => {
  try {
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (!message) return res.status(400).json({ message: "A reply is required" });
    if (message.length > 3000) return res.status(400).json({ message: "Replies must be 3,000 characters or fewer" });

    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) return res.status(404).json({ message: "Enquiry not found" });

    let agentId = null;
    if (req.user.role === "agent") {
      const agent = await Agent.findOne({ user: req.user._id, isActive: true });
      if (!agent || !inquiry.assignedAgents.some((id) => id.toString() === agent._id.toString())) {
        return res.status(403).json({ message: "This enquiry is not assigned to your agent account" });
      }
      agentId = agent._id;
    }

    inquiry.replies.push({ agent: agentId, senderName: req.user.name, message });
    inquiry.status = "responded";
    await inquiry.save();
    await inquiry.populate("assignedAgents", "name isOnline");
    res.json(inquiry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
