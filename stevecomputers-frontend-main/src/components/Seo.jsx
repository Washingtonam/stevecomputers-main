import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import useStoreSettings from "../hooks/useStoreSettings";
import { isPrivateOrUnknownRoute } from "../lib/seoRoutes";

const getSiteOrigin = () => {
  const configuredSiteUrl = import.meta.env.VITE_SITE_URL;

  try {
    const siteUrl = new URL(configuredSiteUrl || window.location.origin);
    if (siteUrl.protocol === "https:" || siteUrl.protocol === "http:") {
      return siteUrl.origin;
    }
  } catch {
    // Use the active deployment origin when the configured URL is invalid.
  }
  return window.location.origin;
};

const setMetaContent = (name, content) => {
  let element = document.head.querySelector(`meta[name="${name}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.name = name;
    document.head.appendChild(element);
  }
  element.content = content;
};

export function RobotsMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    setMetaContent(
      "robots",
      isPrivateOrUnknownRoute(pathname) ? "noindex,nofollow" : "index,follow"
    );
  }, [pathname]);

  return null;
}

export function PageSeo({ title, description, noindex = false }) {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = title;
    setMetaContent("description", description);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = new URL(pathname, `${getSiteOrigin()}/`).href;

    if (noindex) setMetaContent("robots", "noindex,nofollow");
  }, [description, noindex, pathname, title]);

  return null;
}

export function LocalBusinessSchema() {
  const { pathname } = useLocation();
  const { settings } = useStoreSettings();

  useEffect(() => {
    const scriptId = "local-business-jsonld";
    const existing = document.getElementById(scriptId);
    if (isPrivateOrUnknownRoute(pathname)) {
      existing?.remove();
      return;
    }

    const schema = {
      "@context": "https://schema.org",
      "@type": "ComputerStore",
      name: "Steve Computer Warehouse",
      url: getSiteOrigin(),
      areaServed: {
        "@type": "City",
        name: "Benin City"
      }
    };

    if (settings.whatsappPhone) schema.telephone = settings.whatsappPhone;

    const streetAddress = import.meta.env.VITE_BUSINESS_STREET_ADDRESS?.trim();
    if (streetAddress) {
      schema.address = {
        "@type": "PostalAddress",
        streetAddress,
        addressLocality: "Benin City",
        addressCountry: {
          "@type": "Country",
          name: "Nigeria"
        }
      };
    }

    const openingHours = import.meta.env.VITE_BUSINESS_OPENING_HOURS
      ?.split(";")
      .map((hours) => hours.trim())
      .filter(Boolean);
    if (openingHours?.length) schema.openingHours = openingHours;

    const script = existing || document.createElement("script");
    script.id = scriptId;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(schema);
    if (!existing) document.head.appendChild(script);
  }, [pathname, settings.whatsappPhone]);

  return null;
}
