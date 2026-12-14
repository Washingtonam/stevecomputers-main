import useStoreSettings from "../../hooks/useStoreSettings";
import { buildWhatsAppUrl } from "../../lib/salesChat";
import { PageSeo } from "../../components/Seo";

const Training = () => {
  const { settings } = useStoreSettings();
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <PageSeo
        title="Computer & Technology Training in Benin City | Steve Computer Warehouse"
        description="Ask about practical computer repair and installation training with hands-on experience from Steve Computer Warehouse in Benin City, Nigeria."
      />

      <h1 className="text-3xl font-bold mb-4">Computer & Technology Training in Benin City</h1>

      <p className="text-gray-600 mb-4">
        Learn practical tech skills and become a professional technician.
      </p>

      <ul className="mb-6 text-gray-600">
        <li>✔ Computer repairs training</li>
        <li>✔ Installation training</li>
        <li>✔ Hands-on experience</li>
      </ul>

      <a href={buildWhatsAppUrl(settings.whatsappPhone, "Hello, I would like to ask about your training programs.")} target="_blank" rel="noopener noreferrer" aria-disabled={!settings.whatsappPhone} className={`inline-block rounded bg-blue-600 px-6 py-2 text-white ${settings.whatsappPhone ? "" : "pointer-events-none opacity-50"}`}>
        Apply Now
      </a>

    </div>
  );
};

export default Training;