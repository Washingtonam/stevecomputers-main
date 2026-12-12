const express = require("express");
const router = express.Router();

const {
  getDeliveryFees,
  getDeliveryFeeByState,
  createDeliveryFee,
  updateDeliveryFee,
  deleteDeliveryFee
} = require("../controllers/deliveryController");

const { protect, admin } = require("../middleware/authMiddleware");

// ================= PUBLIC =================

// 🔥 THIS FIXES YOUR ERROR (no auth required)
router.get("/", getDeliveryFees);

// 🔥 For single state lookup
router.get("/:state", getDeliveryFeeByState);


// ================= ADMIN =================

router.post("/", protect, admin, createDeliveryFee);
router.put("/:id", protect, admin, updateDeliveryFee);
router.delete("/:id", protect, admin, deleteDeliveryFee);

module.exports = router; 