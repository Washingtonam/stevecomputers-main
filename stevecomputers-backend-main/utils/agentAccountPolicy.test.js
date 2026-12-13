const test = require("node:test");
const assert = require("node:assert/strict");
const { canLinkExistingAccount } = require("./agentAccountPolicy");

test("existing staff accounts can be linked without changing their role or password", () => {
  assert.equal(canLinkExistingAccount("superadmin", false), true);
  assert.equal(canLinkExistingAccount("admin", false), true);
});

test("customers and password-bearing duplicate emails cannot be linked", () => {
  assert.equal(canLinkExistingAccount("user", false), false);
  assert.equal(canLinkExistingAccount("superadmin", true), false);
});
