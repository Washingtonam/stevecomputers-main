const test = require("node:test");
const assert = require("node:assert/strict");
const getUserRoleChangeError = require("./userRolePolicy");

test("allows a superadmin to promote an agent login to admin", () => {
  assert.equal(getUserRoleChangeError("agent", "admin", false), null);
});

test("protects the current superadmin and rejects unsupported roles", () => {
  assert.equal(getUserRoleChangeError("admin", "user", true), "You cannot change your own role");
  assert.equal(getUserRoleChangeError("superadmin", "admin", false), "Cannot modify another superadmin");
  assert.equal(getUserRoleChangeError("agent", "agent", false), "Invalid user role");
});
