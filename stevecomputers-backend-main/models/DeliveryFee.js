const mongoose = require("mongoose");

const deliveryFeeSchema = new mongoose.Schema({
  state: {
    type: String,
    required: true,
    unique: true
  },
  fee: {
    type: Number,
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model("DeliveryFee", deliveryFeeSchema);