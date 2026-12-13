const express = require("express");
const { getPublicSettings, updateSettings } = require("../controllers/settingsController");
const { protect, superadmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/public", getPublicSettings);
router.put("/", protect, superadmin, updateSettings);

module.exports = router;
