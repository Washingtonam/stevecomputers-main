const serviceCatalog = {
  pos: {
    name: "POS installation and business management setup",
    details: [
      "The service page describes business software for tracking sales, stock, and performance.",
      "Published packages: Starter ₦150,000 (offline POS, inventory tracking, sales records, basic training); Business ₦250,000 (multi-user access, stock alerts, sales analytics, customer tracking); Premium ₦350,000 (cloud system, remote monitoring, multi-device login).",
      "The page advertises installation within 24–48 hours. Confirm package fit, availability, and timing with the team."
    ],
    quoteRequirements: ["business type", "number of users or devices", "required features", "installation location", "preferred timing"]
  },
  cctv: {
    name: "CCTV installation",
    details: [
      "The service page says engineers handle CCTV setup, configuration, and maintenance.",
      "No CCTV price is published on the service page; request a quote from the team."
    ],
    quoteRequirements: ["site type and location", "number of cameras or areas to cover", "whether a site assessment is needed", "preferred timing"]
  },
  repairs: {
    name: "Device repairs",
    details: [
      "The service page lists laptop repairs, printer servicing, and software fixes.",
      "No repair price is published on the service page; request a diagnosis and quote."
    ],
    quoteRequirements: ["device type and model", "symptoms or fault", "urgency", "location"]
  },
  training: {
    name: "Computer and technician training",
    details: [
      "The service page describes practical technology skills, computer-repair training, installation training, and hands-on experience.",
      "No training price is published on the service page; ask the team about program fit and scheduling."
    ],
    quoteRequirements: ["training topic", "current experience level", "individual or group", "location or preferred format", "preferred timing"]
  }
};

const getServiceInfo = (service) => {
  const key = String(service || "").trim().toLowerCase();
  return serviceCatalog[key]
    ? { id: key, ...serviceCatalog[key] }
    : null;
};

module.exports = { getServiceInfo };
