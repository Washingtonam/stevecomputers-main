const bcrypt = require("bcryptjs");
const Agent = require("../models/Agent");
const User = require("../models/User");
const { canLinkExistingAccount } = require("../utils/agentAccountPolicy");
const emailQuery = require("../utils/emailQuery");

const publicFields = "name phone title isHot isActive isOnline";

exports.getPublicAgents = async (req, res) => {
  try {
    const agents = await Agent.find({ isActive: true })
      .select(publicFields)
      .sort({ isHot: -1, name: 1 });
    res.json(agents);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAgents = async (req, res) => {
  try {
    const agents = await Agent.find().populate("user", "email role").sort({ isHot: -1, name: 1 });
    res.json(agents.map((agent) => {
      const item = agent.toObject();
      item.email = agent.user?.email || "";
      item.hasLogin = Boolean(agent.user);
      item.linkedRole = agent.user?.role || "";
      delete item.user;
      return item;
    }));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyAvailability = async (req, res) => {
  try {
    const agent = await Agent.findOne({ user: req.user._id }).select("name isActive isOnline");
    if (!agent) return res.status(404).json({ message: "No agent profile is linked to this account" });
    res.json(agent);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateMyAvailability = async (req, res) => {
  try {
    if (typeof req.body.isOnline !== "boolean") {
      return res.status(400).json({ message: "isOnline must be true or false" });
    }

    const agent = await Agent.findOne({ user: req.user._id });
    if (!agent) return res.status(404).json({ message: "No agent profile is linked to this account" });
    if (!agent.isActive && req.body.isOnline) {
      return res.status(403).json({ message: "Ask a superadmin to reactivate your agent profile" });
    }

    agent.isOnline = req.body.isOnline;
    await agent.save();
    res.json({ name: agent.name, isActive: agent.isActive, isOnline: agent.isOnline });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const saveAgentLogin = async (agent, input) => {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  let user = agent.user ? await User.findById(agent.user) : null;

  if (!email && !password) {
    if (user?.role === "agent") {
      user.name = agent.name;
      user.phone = agent.phone;
      await user.save();
    }
    return;
  }
  if (!email || (password && password.length < 8)) {
    const error = new Error("Provide an email and a password of at least 8 characters to create or update a login");
    error.status = 400;
    throw error;
  }

  if (user && user.role !== "agent") {
    if (email !== user.email.toLowerCase() || password) {
      const error = new Error("Credentials for a linked admin account must be managed from that account");
      error.status = 400;
      throw error;
    }
    return;
  }

  const resolvedEmail = email;
  const duplicate = await User.findOne(emailQuery(resolvedEmail));
  if (duplicate && (!user || duplicate._id.toString() !== user._id.toString())) {
    if (canLinkExistingAccount(duplicate.role, Boolean(password))) {
      const alreadyLinked = await Agent.findOne({ user: duplicate._id });
      if (alreadyLinked && alreadyLinked._id.toString() !== agent._id.toString()) {
        const error = new Error("This account is already linked to another agent");
        error.status = 409;
        throw error;
      }
      agent.user = duplicate._id;
      return;
    }
    const error = new Error("An account already uses this email");
    error.status = 409;
    throw error;
  }

  if (!user) {
    if (!password) {
      const error = new Error("A password is required to create an agent login");
      error.status = 400;
      throw error;
    }

    user = await User.create({
      name: agent.name,
      email: resolvedEmail,
      phone: agent.phone,
      password: await bcrypt.hash(password, 10),
      role: "agent"
    });
    agent.user = user._id;
    return;
  }

  user.email = resolvedEmail;
  if (user.role === "agent") {
    user.name = agent.name;
    user.phone = agent.phone;
  }
  if (password) user.password = await bcrypt.hash(password, 10);
  await user.save();
};

exports.createAgent = async (req, res) => {
  try {
    const { name, phone = "", title = "Customer support", isHot = false, isActive = true, isOnline = true } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: "Agent name is required" });

    const agent = new Agent({
      name,
      phone,
      title,
      isHot,
      isActive,
      isOnline: Boolean(isActive && isOnline)
    });
    await saveAgentLogin(agent, req.body);
    await agent.save();
    res.status(201).json(agent);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

exports.updateAgent = async (req, res) => {
  try {
    const agent = await Agent.findById(req.params.id);
    if (!agent) return res.status(404).json({ message: "Agent not found" });

    const { name, phone, title, isHot, isActive, isOnline } = req.body;
    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: "Agent name cannot be empty" });
      agent.name = name.trim();
    }
    if (phone !== undefined) agent.phone = phone.trim();
    if (title !== undefined) agent.title = title.trim();
    if (isHot !== undefined) agent.isHot = Boolean(isHot);
    if (isActive !== undefined) {
      agent.isActive = Boolean(isActive);
      if (!agent.isActive) agent.isOnline = false;
    }
    if (isOnline !== undefined) agent.isOnline = Boolean(isOnline);

    await saveAgentLogin(agent, req.body);
    await agent.save();
    res.json(agent);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};
