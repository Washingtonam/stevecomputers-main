const express = require("express");
const {
  listInvoices,
  listOrderInvoices,
  createInvoice,
  updateInvoice,
  deleteInvoice
} = require("../controllers/invoiceController");
const { protect, teamMember } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, teamMember);
router.get("/orders", listOrderInvoices);
router.get("/", listInvoices);
router.post("/", createInvoice);
router.put("/:id", updateInvoice);
router.delete("/:id", deleteInvoice);

module.exports = router;
