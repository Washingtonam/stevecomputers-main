const test = require("node:test");
const assert = require("node:assert/strict");
const emailQuery = require("./emailQuery");

test("matches emails case-insensitively while escaping regex characters", () => {
  assert.deepEqual(emailQuery("Admin+team@example.com"), {
    email: { $regex: "^Admin\\+team@example\\.com$", $options: "i" }
  });
});
