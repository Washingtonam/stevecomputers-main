const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({

  orderId: {
    type: String,
    required: true,
    unique: true
  },

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  items: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product"
      },
      quantity: Number,
      price: { type: Number, min: 0 }
    }
  ],

  totalAmount: {
    type: Number,
    required: true
  },

  deliveryMethod: {
    type: String, // "delivery" or "pickup"
    required: true
  },

  paymentMethod: {
    type: String, // "online" or "cod"
    required: true
  },

  deliveryFee: {
    type: Number,
    default: 0
  },

  address: {
    type: String
  },

  state: String,
  city: String,

  status: {
    type: String,
    default: "pending" // pending, processing, confirmed, shipped, delivered
  }

}, { timestamps: true });

module.exports = mongoose.model("Order", orderSchema);
