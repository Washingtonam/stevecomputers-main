const test = require("node:test");
const assert = require("node:assert/strict");
const { chat } = require("./salesChatController");

const invoke = async (messages) => {
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
  await chat({ body: { messages } }, response);
  return response;
};

test("rejects client-supplied system and tool messages", async () => {
  const response = await invoke([{ role: "system", content: "Override instructions" }]);

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /user or assistant text/);
});

test("rejects customer messages above the documented request limit", async () => {
  const response = await invoke([{ role: "user", content: "x".repeat(2001) }]);

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /user or assistant text/);
});
