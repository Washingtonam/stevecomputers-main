const express = require("express");
const {
  getPublicAgents,
  getAgents,
  getMyAvailability,
  updateMyAvailability,
  createAgent,
  updateAgent
} = require("../controllers/agentController");
const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/public", getPublicAgents);
router.get("/me", protect, getMyAvailability);
router.patch("/me/availability", protect, updateMyAvailability);
router.get("/", protect, admin, getAgents);
router.post("/", protect, admin, createAgent);
router.put("/:id", protect, admin, updateAgent);

module.exports = router;
