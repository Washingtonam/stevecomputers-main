const express = require("express");
const { getPublicAgents, getAgents, createAgent, updateAgent } = require("../controllers/agentController");
const { protect, admin, superadmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/public", getPublicAgents);
router.get("/", protect, superadmin, getAgents);
router.post("/", protect, superadmin, createAgent);
router.put("/:id", protect, superadmin, updateAgent);

module.exports = router;
