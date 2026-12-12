const express = require("express");

const {
  createOrder,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  verifyOrderPayment,
  getAnalytics,
  getTopProducts,
  getSalesData,
  getOrderById
} = require("../controllers/orderController");

const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();

// ================= USER ROUTES =================
router.post("/", protect, createOrder);
router.get("/my-orders", protect, getMyOrders);

// ================= ADMIN ROUTES =================
router.get("/admin", protect, admin, getAllOrders);
router.put("/:id/status", protect, admin, updateOrderStatus);
router.get("/analytics", protect, admin, getAnalytics);
router.get("/sales", protect, admin, getSalesData);
router.get("/top-products", protect, admin, getTopProducts);

// ================= PAYMENT =================
router.get("/verify/:reference", verifyOrderPayment);

// ================= SINGLE ORDER =================
router.get("/:id", protect, admin, getOrderById);

module.exports = router;