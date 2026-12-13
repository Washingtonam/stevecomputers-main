const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const emailQuery = (email) => ({
  email: { $regex: `^${escapeRegex(email.trim())}$`, $options: "i" }
});

module.exports = emailQuery;
