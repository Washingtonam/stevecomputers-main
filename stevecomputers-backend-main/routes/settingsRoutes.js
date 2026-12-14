const express = require("express");
const { getAdminSettings, getPublicSettings, updateSettings } = require("../controllers/settingsController");
const { protect, superadmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/public", getPublicSettings);
router.get("/", protect, superadmin, getAdminSettings);
router.put("/", protect, superadmin, updateSettings);

module.exports = router;
