const jwt = require("jsonwebtoken");
const User = require("../models/User");

// PROTECT ROUTES (User must be logged in)
exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
    try {
      token = req.headers.authorization.split(" ")[1];

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      req.user = await User.findById(decoded.id).select("-password");

      next();

    } catch (error) {
      res.status(401).json({ message: "Not authorized, token failed" });
    }
  }

  if (!token) {
    res.status(401).json({ message: "Not authorized, no token" });
  }
};

// ADMIN ONLY
exports.admin = (req, res, next) => {
  if (req.user && (req.user.role === "admin" || req.user.role === "superadmin")) {
    next();
  } else {
    res.status(403).json({ message: "Admin access only" });
  }
};

exports.superadmin = (req, res, next) => {
  if (req.user && req.user.role === "superadmin") {
    next();
  } else {
    res.status(403).json({ message: "Superadmin access only" });
  }
};

exports.teamMember = (req, res, next) => {
  if (req.user && ["admin", "superadmin", "agent"].includes(req.user.role)) {
    next();
  } else {
    res.status(403).json({ message: "Team access only" });
  }
};