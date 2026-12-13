const Order = require("../models/Order");
const Product = require("../models/Product");
const generateOrderId = require("../utils/generateOrderId");
const DeliveryFee = require("../models/DeliveryFee");
const { initializePayment, verifyPayment } = require("../services/paymentService");
const { sendOrderNotification } = require("../services/emailService");
const {
  FINALIZED_ORDER_STATUSES,
  REPORTABLE_ORDER_STATUSES,
  decrementStockForItems,
  restoreStockForItems,
  confirmOnlineOrder
} = require("../services/orderFulfillmentService");

const VALID_ORDER_STATUSES = ["pending", ...FINALIZED_ORDER_STATUSES];
const PENDING_ORDER_STATUSES = ["pending", "processing"];

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const notifyAdmin = async (order, user) => {
  try {
    await sendOrderNotification(order, user);
  } catch (error) {
    console.error("Failed to send order notification", error.message);
  }
};

const getDeliveryFee = async (deliveryMethod, state) => {
  if (deliveryMethod !== "delivery") return 0;

  if (!state) {
    throw createHttpError("State is required for delivery", 400);
  }

  const delivery = await DeliveryFee.findOne({
    state: { $regex: new RegExp(`^${state}$`, "i") }
  });

  if (delivery) return delivery.fee;

  // fallback (safe default)
  return 5000;
};

const priceOrderItems = async (items) => {
  let totalAmount = 0;
  const pricedItems = [];

  for (const item of items) {
    const product = await Product.findById(item.product);

    if (!product) {
      throw createHttpError("Product not found", 404);
    }

    if (product.stock < item.quantity) {
      throw createHttpError(`Not enough stock for ${product.name}`, 400);
    }

    const price = product.discountPrice || product.price;
    totalAmount += price * item.quantity;
    pricedItems.push({
      product: product._id,
      quantity: item.quantity,
      price
    });
  }

  return { items: pricedItems, totalAmount };
};


// =======================
// CREATE ORDER (SECURE)
// =======================
exports.createOrder = async (req, res) => {
  try {
    const {
      items,
      deliveryMethod,
      paymentMethod,
      address,
      state,
      city
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: "No items in order" });
    }

    if (!deliveryMethod || !paymentMethod) {
      return res.status(400).json({ message: "Missing delivery or payment method" });
    }

    if (deliveryMethod === "pickup" && paymentMethod === "cod") {
      return res.status(400).json({
        message: "Pay on delivery not allowed for pickup"
      });
    }

    const pricedOrder = await priceOrderItems(items);
    const deliveryFee = await getDeliveryFee(deliveryMethod, state);

    if (paymentMethod === "online") {
      const order = await Order.create({
        orderId: generateOrderId(),
        user: req.user._id,
        items: pricedOrder.items,
        totalAmount: pricedOrder.totalAmount + deliveryFee,
        deliveryMethod,
        paymentMethod,
        deliveryFee,
        address,
        state,
        city,
        status: "pending"
      });

      try {
        const paymentUrl = await initializePayment(
          req.user.email,
          order.totalAmount,
          order.orderId
        );

        return res.json({
          order,
          paymentUrl
        });
      } catch (error) {
        await Order.findByIdAndDelete(order._id);
        throw error;
      }
    }

    await decrementStockForItems(items);

    try {
      const order = await Order.create({
        orderId: generateOrderId(),
        user: req.user._id,
        items: pricedOrder.items,
        totalAmount: pricedOrder.totalAmount + deliveryFee,
        deliveryMethod,
        paymentMethod,
        deliveryFee,
        address,
        state,
        city,
        status: "confirmed"
      });

      const populatedOrder = await order.populate("items.product", "name price images");
      await notifyAdmin(populatedOrder, req.user);

      res.json(populatedOrder);
    } catch (error) {
      await restoreStockForItems(items);
      throw error;
    }
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message });
  }
};

// =======================
// GET USER ORDERS
// =======================
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate("items.product");

    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// ADMIN ORDERS
// =======================
exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email phone")
      .populate("items.product", "name price images")
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!VALID_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid order status" });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    order.status = status;
    await order.save();

    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// VERIFY PAYMENT
// =======================
exports.verifyOrderPayment = async (req, res) => {
  try {
    const { reference } = req.params;
    const paymentData = await verifyPayment(reference);

    if (paymentData.status !== "success") {
      return res.status(400).json({ message: "Payment not successful" });
    }

    const order = await Order.findOne({ orderId: reference });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.paymentMethod !== "online") {
      return res.status(400).json({ message: "Order does not require online verification" });
    }

    const confirmedOrder = await confirmOnlineOrder(order._id);

    res.json({
      message: "Payment verified",
      order: confirmedOrder
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message });
  }
};

// =======================
// ADMIN ANALYTICS
// =======================
exports.getAnalytics = async (req, res) => {
  try {
    const orders = await Order.find();
    const reportableOrders = orders.filter((order) =>
      REPORTABLE_ORDER_STATUSES.includes(order.status)
    );

    const totalOrders = orders.length;
    const totalRevenue = reportableOrders.reduce(
      (sum, order) => sum + order.totalAmount,
      0
    );
    const pendingOrders = orders.filter((order) =>
      PENDING_ORDER_STATUSES.includes(order.status)
    ).length;
    const deliveredOrders = orders.filter(
      (order) => order.status === "delivered"
    ).length;

    res.json({
      totalOrders,
      totalRevenue,
      pendingOrders,
      deliveredOrders
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// ADMIN CHARTS
// =======================
exports.getSalesData = async (req, res) => {
  try {
    const orders = await Order.find({
      status: { $in: REPORTABLE_ORDER_STATUSES }
    });

    const salesMap = {};

    orders.forEach((order) => {
      const date = new Date(order.createdAt).toLocaleDateString();

      if (!salesMap[date]) {
        salesMap[date] = 0;
      }

      salesMap[date] += order.totalAmount;
    });

    const salesData = Object.keys(salesMap).map((date) => ({
      date,
      revenue: salesMap[date]
    }));

    res.json(salesData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// TOP SELLING PRODUCTS
// =======================
exports.getTopProducts = async (req, res) => {
  try {
    const orders = await Order.find({
      status: { $in: REPORTABLE_ORDER_STATUSES }
    }).populate("items.product");

    const productMap = {};

    orders.forEach((order) => {
      order.items.forEach((item) => {
        if (!item.product) {
          return;
        }

        const productId = item.product._id.toString();

        if (!productMap[productId]) {
          productMap[productId] = {
            name: item.product.name,
            totalSold: 0
          };
        }

        productMap[productId].totalSold += item.quantity;
      });
    });

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.totalSold - a.totalSold)
      .slice(0, 5);

    res.json(topProducts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// GET SINGLE ORDER (ADMIN)
// =======================
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("user", "name email phone")
      .populate("items.product", "name");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.json(order);

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};