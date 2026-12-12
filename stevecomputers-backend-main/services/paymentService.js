const axios = require("axios");

const defaultClientUrl = "http://localhost:5173";

const getPaystackCallbackUrl = () => {
  if (process.env.PAYSTACK_CALLBACK_URL) {
    return process.env.PAYSTACK_CALLBACK_URL;
  }

  const clientUrl = process.env.CLIENT_URL || defaultClientUrl;
  return `${clientUrl.replace(/\/$/, "")}/success`;
};

// INITIALIZE PAYMENT
exports.initializePayment = async (email, amount, orderId) => {
  const response = await axios.post(
    "https://api.paystack.co/transaction/initialize",
    {
      email,
      amount: amount * 100,
      reference: orderId,
      callback_url: getPaystackCallbackUrl()
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json"
      }
    }
  );

  return response.data.data.authorization_url;
};

// VERIFY PAYMENT
exports.verifyPayment = async (reference) => {
  try {
    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`
        }
      }
    );

    return response.data.data;

  } catch (error) {
    throw new Error("Payment verification failed");
  }
};
