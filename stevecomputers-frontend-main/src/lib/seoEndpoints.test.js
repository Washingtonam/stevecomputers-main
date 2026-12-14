import test from "node:test";
import assert from "node:assert/strict";
import robots from "../../api/robots.js";
import sitemap from "../../api/sitemap.js";

const makeResponse = () => ({
  headers: {},
  statusCode: 0,
  body: "",
  setHeader(name, value) {
    this.headers[name] = value;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  send(body) {
    this.body = body;
    return this;
  }
});

test("robots endpoint blocks private areas and points to deployment sitemap", () => {
  const response = makeResponse();
  robots({ headers: { host: "store.example", "x-forwarded-proto": "https" } }, response);

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Disallow: \/admin/);
  assert.match(response.body, /Disallow: \/agent/);
  assert.match(response.body, /Sitemap: https:\/\/store\.example\/sitemap\.xml/);
});

test("sitemap includes only known pages and products returned by the public API", async () => {
  const originalFetch = globalThis.fetch;
  const response = makeResponse();
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [{ _id: "real-product-1", updatedAt: "2026-01-02T00:00:00.000Z" }]
  });

  try {
    await sitemap({ headers: { host: "store.example" } }, response);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /https:\/\/store\.example\/services\/cctv/);
  assert.match(response.body, /https:\/\/store\.example\/product\/real-product-1/);
  assert.doesNotMatch(response.body, /\/admin|\/login|fake-product/);
});

test("sitemap returns 502 and logs when the public products API fails", async () => {
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const response = makeResponse();
  let loggedError;
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  console.error = (...args) => { loggedError = args; };

  try {
    await sitemap({ headers: { host: "store.example" } }, response);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  }

  assert.equal(response.statusCode, 502);
  assert.equal(response.body, "Sitemap product data is temporarily unavailable.");
  assert.equal(response.headers["Content-Type"], "text/plain; charset=utf-8");
  assert.match(loggedError[0], /Unable to fetch products for sitemap/);
});
