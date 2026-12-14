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

export default function robots(request, response) {
  const origin = getSiteOrigin(request);
  const sitemapLine = origin ? `Sitemap: ${origin}/sitemap.xml\n` : "";
  const content = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /agent
Disallow: /login
Disallow: /register
Disallow: /cart
Disallow: /checkout
Disallow: /success
Disallow: /orders
Disallow: /profile
${sitemapLine}`;

  response.setHeader("Content-Type", "text/plain; charset=utf-8");
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  response.setHeader("Cache-Control", "public, max-age=300");
  response.status(200).send(content);
}
