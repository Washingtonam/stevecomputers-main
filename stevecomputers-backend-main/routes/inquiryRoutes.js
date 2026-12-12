const express = require("express");
const {
  createInquiry,
  getCustomerInquiry,
  replyAsCustomer,
  getInbox,
  replyToInquiry
} = require("../controllers/inquiryController");
const { protect, teamMember } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", createInquiry);
router.get("/public/:id", getCustomerInquiry);
router.post("/public/:id/replies", replyAsCustomer);
router.get("/", protect, teamMember, getInbox);
router.post("/:id/replies", protect, teamMember, replyToInquiry);

module.exports = router;
