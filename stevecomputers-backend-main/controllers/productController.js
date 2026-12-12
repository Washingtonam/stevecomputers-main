const Product = require("../models/Product");

// =======================
// CREATE PRODUCT (CLOUDINARY)
// =======================
exports.createProduct = async (req, res) => {
  try {
    const { name, price } = req.body;

    if (!name || price === undefined) {
      return res.status(400).json({ message: "Name and price are required" });
    }

    // 🔥 GET CLOUDINARY IMAGE URLs
    const imageUrls = req.files?.map((file) => file.path) || [];

    const product = await Product.create({
      ...req.body,
      price: Number(price),
      stock: Number(req.body.stock || 0),
      images: imageUrls
    });

    res.status(201).json(product);

  } catch (error) {
    console.error("CREATE ERROR:", error);
    res.status(500).json({ error: error.message });
  }
};

// =======================
// GET PRODUCTS
// =======================
exports.getProducts = async (req, res) => {
  try {
    const {
      page,
      limit = 10,
      search = "",
      category = "",
      stock
    } = req.query;

    const query = {};

    if (search) {
      query.name = { $regex: search, $options: "i" };
    }

    if (category) {
      query.category = { $regex: category, $options: "i" };
    }

    if (stock === "low") {
      query.stock = { $lte: 5 };
    }

    if (stock === "in") {
      query.stock = { $gt: 5 };
    }

    if (!page) {
      const products = await Product.find(query).sort({ createdAt: -1 });
      return res.json(products);
    }

    const total = await Product.countDocuments(query);

    const products = await Product.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      products,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);
    res.status(500).json({ error: error.message });
  }
};

// =======================
// GET SINGLE PRODUCT
// =======================
exports.getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// UPDATE PRODUCT (WITH OPTIONAL IMAGE UPDATE)
// =======================
exports.updateProduct = async (req, res) => {
  try {
    let updateData = {
      ...req.body,
      price: Number(req.body.price),
      stock: Number(req.body.stock)
    };

    // 🔥 IF NEW IMAGES ARE UPLOADED → REPLACE
    if (req.files && req.files.length > 0) {
      updateData.images = req.files.map((file) => file.path);
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);

  } catch (error) {
    console.error("UPDATE ERROR:", error);
    res.status(500).json({ error: error.message });
  }
};

// =======================
// DELETE PRODUCT
// =======================
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json({ message: "Product deleted successfully" });

  } catch (error) {
    console.error("DELETE ERROR:", error);
    res.status(500).json({ error: error.message });
  }
};

// =======================
// LOW STOCK
// =======================
exports.getLowStockProducts = async (req, res) => {
  try {
    const products = await Product.find({ stock: { $lte: 5 } });
    res.json(products);

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// BULK DELETE
// =======================
exports.bulkDeleteProducts = async (req, res) => {
  try {
    const { ids } = req.body;

    if (!ids || ids.length === 0) {
      return res.status(400).json({ message: "No IDs provided" });
    }

    await Product.deleteMany({ _id: { $in: ids } });

    res.json({ message: "Products deleted successfully" });

  } catch (error) {
    console.error("BULK DELETE ERROR:", error);
    res.status(500).json({ error: error.message });
  }
};