const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, lowercase: true, trim: true },
  phone: String,
  address: { type: String, default: "" },
  city: { type: String, default: "" },
  state: { type: String, default: "" },
  postalCode: { type: String, default: "" },
  password: String,
  role: {
    type: String,
    enum: ["user", "agent", "admin", "superadmin"],
    default: "user"
  }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);