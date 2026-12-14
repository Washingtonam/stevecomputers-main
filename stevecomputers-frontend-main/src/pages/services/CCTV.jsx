import useStoreSettings from "../../hooks/useStoreSettings";
import { buildWhatsAppUrl } from "../../lib/salesChat";
import { PageSeo } from "../../components/Seo";

const CCTV = () => {
  const { settings } = useStoreSettings();
  const whatsappLink = buildWhatsAppUrl(
    settings.whatsappPhone,
    "Hello, I would like to ask about CCTV installation."
  );

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <PageSeo
        title="CCTV Installation in Benin City | Steve Computer Warehouse"
        description="Ask Steve Computer Warehouse about CCTV installation, setup, configuration and maintenance for homes and businesses in Benin City, Nigeria."
      />

      <h1 className="text-3xl font-bold mb-4">CCTV Installation in Benin City</h1>

      <p className="text-gray-600 mb-4">
        Secure your home or business with our professional CCTV installation services.
      </p>

      <p className="mb-6">
        Our engineers handle setup, configuration, and maintenance.
      </p>

      <a
        href={whatsappLink || undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!whatsappLink}
        tabIndex={whatsappLink ? undefined : -1}
        className={`inline-block bg-blue-600 text-white px-6 py-2 rounded ${whatsappLink ? "" : "pointer-events-none opacity-50"}`}
      >
        Message us on WhatsApp
      </a>

    </div>
  );
};

export default CCTV;