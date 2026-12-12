const express = require("express");

const productController = require("../controllers/productController");

const {
  createProduct,
  getProducts,
  getProduct,
  deleteProduct,
  getLowStockProducts,
  updateProduct,
  bulkDeleteProducts
} = productController;

const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();

// ================= PUBLIC =================
router.get("/", getProducts);

// ⚠️ MUST be before /:id
router.get("/low-stock", protect, admin, getLowStockProducts);

// ================= ADMIN =================

// BULK DELETE
router.post("/bulk-delete", protect, admin, bulkDeleteProducts);

// ✅ CREATE (NO multer here anymore)
router.post("/", protect, admin, createProduct);

// ✅ UPDATE
router.put("/:id", protect, admin, updateProduct);

// DELETE
router.delete("/:id", protect, admin, deleteProduct);

// ================= SINGLE =================
router.get("/:id", getProduct);

module.exports = router;