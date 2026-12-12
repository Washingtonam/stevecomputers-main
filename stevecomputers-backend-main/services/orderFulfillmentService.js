const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const { sendOrderNotification } = require("./emailService");

const FINALIZED_ORDER_STATUSES = ["confirmed", "shipped", "delivered"];
const REPORTABLE_ORDER_STATUSES = [...FINALIZED_ORDER_STATUSES];
const PROCESSING_ORDER_STATUS = "processing";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getProductId = (item) => item.product?._id || item.product;

const populateOrderItems = async (order) =>
  order.populate("items.product", "name price images");

const restoreStockForItems = async (items) => {
  await Promise.all(
    items.map((item) =>
      Product.findByIdAndUpdate(getProductId(item), {
        $inc: { stock: item.quantity }
      })
    )
  );
};

const decrementStockForItems = async (items) => {
  const appliedAdjustments = [];

  try {
    for (const item of items) {
      const productId = getProductId(item);
      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: productId,
          stock: { $gte: item.quantity }
        },
        {
          $inc: { stock: -item.quantity }
        },
        {
          new: true
        }
      ).select("name");

      if (!updatedProduct) {
        const product = await Product.findById(productId).select("name");
        const error = new Error(
          `Not enough stock for ${product?.name || "this product"}`
        );
        error.statusCode = 409;
        throw error;
      }

      appliedAdjustments.push({
        product: productId,
        quantity: item.quantity
      });
    }
  } catch (error) {
    if (appliedAdjustments.length > 0) {
      await restoreStockForItems(appliedAdjustments);
    }

    throw error;
  }
};

const notifyAdmin = async (order) => {
  const user = await User.findById(order.user).select("name email phone");

  if (!user) {
    return;
  }

  try {
    await sendOrderNotification(order, user);
  } catch (error) {
    console.error("Failed to send order notification", error.message);
  }
};

const waitForFinalizedOrder = async (orderId) => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const latestOrder = await Order.findById(orderId);

    if (!latestOrder) {
      return null;
    }

    if (FINALIZED_ORDER_STATUSES.includes(latestOrder.status)) {
      return populateOrderItems(latestOrder);
    }

    if (latestOrder.status !== PROCESSING_ORDER_STATUS) {
      return latestOrder;
    }

    await sleep(200);
  }

  return Order.findById(orderId);
};

const confirmOnlineOrder = async (orderId) => {
  const existingOrder = await Order.findById(orderId);

  if (!existingOrder) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  if (existingOrder.paymentMethod !== "online") {
    return populateOrderItems(existingOrder);
  }

  if (FINALIZED_ORDER_STATUSES.includes(existingOrder.status)) {
    return populateOrderItems(existingOrder);
  }

  const claimedOrder = await Order.findOneAndUpdate(
    {
      _id: orderId,
      paymentMethod: "online",
      status: "pending"
    },
    {
      $set: { status: PROCESSING_ORDER_STATUS }
    },
    {
      new: true
    }
  );

  if (!claimedOrder) {
    const latestOrder = await waitForFinalizedOrder(orderId);

    if (!latestOrder) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }

    if (FINALIZED_ORDER_STATUSES.includes(latestOrder.status)) {
      return populateOrderItems(latestOrder);
    }

    const error = new Error("Payment confirmation is still processing");
    error.statusCode = 409;
    throw error;
  }

  try {
    await decrementStockForItems(claimedOrder.items);

    claimedOrder.status = "confirmed";
    await claimedOrder.save();
  } catch (error) {
    await Order.findByIdAndUpdate(orderId, { status: "pending" });
    throw error;
  }

  const populatedOrder = await populateOrderItems(claimedOrder);
  await notifyAdmin(populatedOrder);

  return populatedOrder;
};

module.exports = {
  FINALIZED_ORDER_STATUSES,
  REPORTABLE_ORDER_STATUSES,
  decrementStockForItems,
  restoreStockForItems,
  confirmOnlineOrder
};
