const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },

  description: String,

  price: {
    type: Number,
    required: true
  },

  discountPrice: Number,

  images: [String], // multiple images

  category: {
    type: String
  },

  stock: {
    type: Number,
    default: 0
  },

  isPackage: {
    type: Boolean,
    default: false
  }

}, { timestamps: true });

module.exports = mongoose.model("Product", productSchema);