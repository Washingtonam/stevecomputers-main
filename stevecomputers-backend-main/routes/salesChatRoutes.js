const express = require("express");
const { chat } = require("../controllers/salesChatController");

const router = express.Router();

router.post("/", chat);

module.exports = router;
