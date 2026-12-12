const DeliveryFee = require("../models/DeliveryFee");

// =======================
// GET ALL DELIVERY FEES
// =======================
exports.getDeliveryFees = async (req, res) => {
  try {
    const fees = await DeliveryFee.find().sort({ state: 1 });
    res.json(fees);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// GET SINGLE STATE FEE
// =======================
exports.getDeliveryFeeByState = async (req, res) => {
  try {
    const { state } = req.params;

    const fee = await DeliveryFee.findOne({ state });

    if (!fee) {
      return res.json({ fee: 5000 }); // fallback
    }

    res.json(fee);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// CREATE / ADD NEW STATE
// =======================
exports.createDeliveryFee = async (req, res) => {
  try {
    const { state, fee } = req.body;

    if (!state || fee == null) {
      return res.status(400).json({ message: "State and fee required" });
    }

    const exists = await DeliveryFee.findOne({ state });
    if (exists) {
      return res.status(400).json({ message: "State already exists" });
    }

    const newFee = await DeliveryFee.create({ state, fee });

    res.json(newFee);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// UPDATE FEE
// =======================
exports.updateDeliveryFee = async (req, res) => {
  try {
    const { id } = req.params;
    const { fee } = req.body;

    const updated = await DeliveryFee.findByIdAndUpdate(
      id,
      { fee },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: "Not found" });
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// =======================
// DELETE STATE
// =======================
exports.deleteDeliveryFee = async (req, res) => {
  try {
    await DeliveryFee.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};