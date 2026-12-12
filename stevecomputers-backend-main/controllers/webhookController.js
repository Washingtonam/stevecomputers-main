const crypto = require("crypto");
const Order = require("../models/Order");
const { confirmOnlineOrder } = require("../services/orderFulfillmentService");

exports.handleWebhook = async (req, res) => {
  try {
    const secret = process.env.PAYSTACK_SECRET_KEY;

    const hash = crypto
      .createHmac("sha512", secret)
      .update(req.body)
      .digest("hex");

    if (hash !== req.headers["x-paystack-signature"]) {
      return res.status(401).send("Invalid signature");
    }

    const event = JSON.parse(req.body);

    if (event.event === "charge.success") {
      const reference = event.data.reference;
      const order = await Order.findOne({ orderId: reference });

      if (order && order.paymentMethod === "online") {
        await confirmOnlineOrder(order._id);
      }
    }

    res.sendStatus(200);
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message });
  }
};
