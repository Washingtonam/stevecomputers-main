import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateOrUnknownRoute } from "./seoRoutes.js";

test("private account and staff routes are excluded from indexing", () => {
  for (const pathname of ["/admin", "/admin/orders/1", "/agent/inbox", "/login", "/orders/123"]) {
    assert.equal(isPrivateOrUnknownRoute(pathname), true, `${pathname} should be private`);
  }
});

test("known storefront routes and real product detail paths can be indexed", () => {
  for (const pathname of ["/", "/products", "/product/abc123", "/services/repairs", "/about"]) {
    assert.equal(isPrivateOrUnknownRoute(pathname), false, `${pathname} should be public`);
  }
});

test("unrecognized routes are not indexable", () => {
  assert.equal(isPrivateOrUnknownRoute("/unknown-page"), true);
});
