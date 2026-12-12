const User = require("../models/User");
const bcrypt = require("bcryptjs");

// ================= UPDATE PROFILE =================
exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) return res.status(404).json({ message: "User not found" });

    user.name = req.body.name || user.name;
    user.phone = req.body.phone || user.phone;

    const updated = await user.save();

    res.json({
      user: {
        _id: updated._id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        role: updated.role
      }
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= CHANGE PASSWORD =================
exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);

    const isMatch = await bcrypt.compare(oldPassword, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: "Old password incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, 10);

    await user.save();

    res.json({ message: "Password updated successfully" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= GET ALL USERS (ADMIN) =================
exports.getUsers = async (req, res) => {
  const users = await User.find().select("-password");
  res.json(users);
};

// ================= CHANGE ROLE (SUPER ADMIN ONLY) =================
exports.updateUserRole = async (req, res) => {
  try {
    // ✅ ONLY SUPERADMIN CAN DO THIS
    if (req.user.role !== "superadmin") {
      return res.status(403).json({ message: "Superadmin only" });
    }

    const { role } = req.body;
    const userToUpdate = await User.findById(req.params.id);

    if (!userToUpdate) {
      return res.status(404).json({ message: "User not found" });
    }

    // ❌ PREVENT CHANGING YOURSELF
    if (userToUpdate._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot change your own role" });
    }

    // ❌ PREVENT DOWNGRADING ANOTHER SUPERADMIN
    if (userToUpdate.role === "superadmin") {
      return res.status(400).json({ message: "Cannot modify another superadmin" });
    }

    userToUpdate.role = role;
    await userToUpdate.save();

    res.json({ message: "Role updated successfully" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};