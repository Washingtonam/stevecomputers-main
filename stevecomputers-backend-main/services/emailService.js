const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

exports.sendOrderNotification = async (order, user) => {
  const itemsList = order.items
    .map((item) => {
      const productName =
        typeof item.product === "object"
          ? item.product.name || item.product._id || item.product.toString()
          : item.product;

      return `- ${productName} x ${item.quantity}`;
    })
    .join("\n");

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: process.env.ADMIN_EMAIL,
    subject: `🛒 New Order: ${order.orderId}`,
    text: `
New Order Received!

Order ID: ${order.orderId}
Customer: ${user.email}
Total: ₦${order.totalAmount}

Items:
${itemsList}

Delivery: ${order.deliveryMethod}
Address: ${order.address || "N/A"}
    `
  };

  await transporter.sendMail(mailOptions);
};
