const express = require("express");
const router = express.Router();

const {
  updateProfile,
  changePassword,
  getUsers,
  updateUserRole
} = require("../controllers/userController");

const { protect, admin } = require("../middleware/authMiddleware");

// USER
router.put("/profile", protect, updateProfile);
router.put("/password", protect, changePassword);

// ADMIN
router.get("/", protect, admin, getUsers);

// SUPER ADMIN (we’ll restrict in frontend)
router.put("/:id/role", protect, admin, updateUserRole);

module.exports = router;