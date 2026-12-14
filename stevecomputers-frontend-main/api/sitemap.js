const DEFAULT_API_BASE_URL = "https://stevecomputers-backend.onrender.com";
const PUBLIC_PATHS = [
  "/",
  "/products",
  "/about",
  "/contact",
  "/services/pos",
  "/services/cctv",
  "/services/repairs",
  "/services/training"
];

const getSiteOrigin = (request) => {
  const configuredUrl = globalThis.process?.env?.VITE_SITE_URL;
  if (configuredUrl) {
    try {
      const siteUrl = new URL(configuredUrl);
      if (siteUrl.protocol === "https:" || siteUrl.protocol === "http:") {
        return siteUrl.origin;
      }
    } catch {
      // Fall back to the origin handling this request.
    }
  }

  const forwardedHost = request.headers["x-forwarded-host"];
  const host = (forwardedHost || request.headers.host || "").split(",")[0].trim();
  const forwardedProtocol = request.headers["x-forwarded-proto"];
  const protocol = (forwardedProtocol || "https").split(",")[0].trim();
  return host ? `${protocol}://${host}` : "";
};

const escapeXml = (value) => value
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&apos;");

const getProducts = async () => {
  const apiBaseUrl = (
    globalThis.process?.env?.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
  ).replace(/\/$/, "");

  const response = await fetch(`${apiBaseUrl}/api/products`);
  if (!response.ok) {
    throw new Error(`Public products API responded with HTTP ${response.status}`);
  }

  const data = await response.json();
  const products = Array.isArray(data)
    ? data
    : Array.isArray(data?.products)
      ? data.products
      : null;
  if (!products || products.some((product) => !product?._id && !product?.id)) {
    throw new Error("Public products API returned an invalid product list");
  }
  return products;
};

export default async function sitemap(request, response) {
  const siteOrigin = getSiteOrigin(request);
  if (!siteOrigin) {
    response.status(500).send("Set VITE_SITE_URL or serve this endpoint from a configured host.");
    return;
  }

  let products;
  try {
    products = await getProducts();
  } catch (error) {
    console.error("Unable to fetch products for sitemap:", error);
    response.setHeader("Content-Type", "text/plain; charset=utf-8");
    response.status(502).send("Sitemap product data is temporarily unavailable.");
    return;
  }

  const entries = PUBLIC_PATHS.map((path) => ({
    loc: `${siteOrigin}${path}`,
    lastmod: ""
  }));
  for (const product of products) {
    const id = product?._id || product?.id;
    if (!id) continue;

    const lastModified = product.updatedAt || product.createdAt;
    const lastmod = lastModified && !Number.isNaN(Date.parse(lastModified))
      ? `<lastmod>${new Date(lastModified).toISOString()}</lastmod>`
      : "";
    entries.push({
      loc: new URL(`/product/${encodeURIComponent(id)}`, siteOrigin).href,
      lastmod
    });
  }

  const urlEntries = entries.map(({ loc, lastmod }) =>
    `<url><loc>${escapeXml(loc)}</loc>${lastmod}</url>`
  );

  response.setHeader("Content-Type", "application/xml; charset=utf-8");
  response.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
  response.status(200).send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urlEntries.join("")}</urlset>`
  );
}
