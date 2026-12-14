import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiUrl } from "../../lib/api";

const Settings = () => {
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [enableOrderInvoiceJpg, setEnableOrderInvoiceJpg] = useState(true);
  const [showPrices, setShowPrices] = useState(true);
  const [showStockCount, setShowStockCount] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const token = localStorage.getItem("token");

  useEffect(() => {
    let active = true;
    fetch(apiUrl("/api/settings/public"))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load store settings");
        if (active) {
          setWhatsappPhone(data.whatsappPhone || "");
          setEnableOrderInvoiceJpg(data.enableOrderInvoiceJpg !== false);
          setShowPrices(data.showPrices !== false);
          setShowStockCount(data.showStockCount === true);
        }
      })
      .catch((error) => toast.error(error.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const saveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(apiUrl("/api/settings"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ whatsappPhone, enableOrderInvoiceJpg, showPrices, showStockCount })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save settings");
      setWhatsappPhone(data.whatsappPhone);
      setEnableOrderInvoiceJpg(data.enableOrderInvoiceJpg !== false);
      setShowPrices(data.showPrices !== false);
      setShowStockCount(data.showStockCount === true);
      toast.success("Store settings saved");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Super Admin</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-950">Store settings</h1>
        <p className="mt-2 text-sm text-slate-500">Manage the team WhatsApp contact, invoice exports, and sales chat display.</p>
      </header>

      <section className="max-w-2xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-2xl" aria-hidden="true">💬</div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">WhatsApp contact</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">This is the default support number used across the storefront and sales handoff. Enter the country code and number; spaces and a leading + are okay.</p>
          </div>
        </div>
        <form onSubmit={saveSettings} className="mt-6">
          <label htmlFor="whatsapp-number" className="block text-sm font-semibold text-slate-700">WhatsApp number</label>
          <input
            id="whatsapp-number"
            type="tel"
            required
            minLength={8}
            maxLength={24}
            disabled={loading}
            value={whatsappPhone}
            onChange={(event) => setWhatsappPhone(event.target.value)}
            placeholder="+234 812 909 7599"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"
          />
          <p className="mt-2 text-xs text-slate-500">The number is normalized before it is used in WhatsApp links.</p>
          <label className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 p-4">
            <input
              type="checkbox"
              checked={enableOrderInvoiceJpg}
              disabled={loading || saving}
              onChange={(event) => setEnableOrderInvoiceJpg(event.target.checked)}
              className="mt-1 h-4 w-4 accent-emerald-700"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-800">Show JPG download on order invoices</span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">Only super admins can change this. This setting affects order invoice pages; PDF download remains available.</span>
            </span>
          </label>
          <div className="mt-6 border-t border-slate-200 pt-5">
            <h2 className="text-sm font-bold text-slate-900">Sales chat display</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">These settings apply immediately to new sales-chat replies.</p>
            <label className="mt-3 flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={showPrices}
                disabled={loading || saving}
                onChange={(event) => setShowPrices(event.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">Show product and service prices in chat</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">When off, the assistant says prices are available on request and offers a team handoff.</span>
              </span>
            </label>
            <label className="mt-3 flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={showStockCount}
                disabled={loading || saving}
                onChange={(event) => setShowStockCount(event.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">Show numeric stock counts</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">Off by default; availability is described without raw counts when a customer asks.</span>
              </span>
            </label>
          </div>
          <button type="submit" disabled={loading || saving} className="mt-5 rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
            {loading ? "Loading…" : saving ? "Saving…" : "Save settings"}
          </button>
        </form>
      </section>
    </div>
  );
};

export default Settings;
