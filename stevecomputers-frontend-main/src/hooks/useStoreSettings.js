import { useEffect, useState } from "react";
import { apiUrl } from "../lib/api";

const useStoreSettings = () => {
  const [settings, setSettings] = useState({ whatsappPhone: "", enableOrderInvoiceJpg: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(apiUrl("/api/settings/public"))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load store contact settings");
        if (active) setSettings(data);
      })
      .catch((fetchError) => {
        if (active) setError(fetchError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return { settings, loading, error };
};

export default useStoreSettings;
