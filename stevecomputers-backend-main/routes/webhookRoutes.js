const express = require("express");
const router = express.Router();
const { handleWebhook } = require("../controllers/webhookController");

// IMPORTANT: raw body needed for Paystack
router.post("/paystack", express.raw({ type: "application/json" }), handleWebhook);

module.exports = router;