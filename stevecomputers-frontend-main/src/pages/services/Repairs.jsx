import useStoreSettings from "../../hooks/useStoreSettings";
import { buildWhatsAppUrl } from "../../lib/salesChat";
import { PageSeo } from "../../components/Seo";

const Repairs = () => {
  const { settings } = useStoreSettings();
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <PageSeo
        title="Computer, Laptop & Printer Repairs in Benin City | Steve Computer Warehouse"
        description="Get laptop repairs, printer servicing and software fixes from Steve Computer Warehouse in Benin City, Nigeria."
      />

      <h1 className="text-3xl font-bold mb-4">Computer, Laptop & Printer Repairs in Benin City</h1>

      <p className="text-gray-600 mb-4">
        We repair laptops, printers, and other gadgets quickly and professionally.
      </p>

      <ul className="mb-6 text-gray-600">
        <li>✔ Laptop repairs</li>
        <li>✔ Printer servicing</li>
        <li>✔ Software fixes</li>
      </ul>

      <a href={buildWhatsAppUrl(settings.whatsappPhone, "Hello, I would like to request a device repair.")} target="_blank" rel="noopener noreferrer" aria-disabled={!settings.whatsappPhone} className={`inline-block rounded bg-green-600 px-6 py-2 text-white ${settings.whatsappPhone ? "" : "pointer-events-none opacity-50"}`}>
        Request Repair
      </a>

    </div>
  );
};

export default Repairs;