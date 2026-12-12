const mongoose = require("mongoose");

const agentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  title: { type: String, trim: true, default: "Customer support" },
  isHot: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  isOnline: { type: Boolean, default: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true }
}, { timestamps: true });

module.exports = mongoose.model("Agent", agentSchema);
