import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { apiUrl } from "../../lib/api";

const Settings = () => {
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [enableOrderInvoiceJpg, setEnableOrderInvoiceJpg] = useState(true);
  const [showPrices, setShowPrices] = useState(true);
  const [showStockCount, setShowStockCount] = useState(false);
  const [assistantSettings, setAssistantSettings] = useState({
    salesAssistantEnabled: true,
    salesAssistantProductsEnabled: true,
    salesAssistantServices: [],
    salesAssistantAgentIds: [],
    salesAssistantWelcomeMessage: "",
    salesAssistantTone: "friendly",
    salesAssistantHandoffTemplate: "",
    salesAssistantUsageCount: 0,
    salesAssistantHandoffCount: 0
  });
  const [agents, setAgents] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const token = localStorage.getItem("token");

  useEffect(() => {
    let active = true;
    fetch(apiUrl("/api/settings"), { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load store settings");
        if (active) {
          setWhatsappPhone(data.whatsappPhone || "");
          setEnableOrderInvoiceJpg(data.enableOrderInvoiceJpg !== false);
          setShowPrices(data.showPrices !== false);
          setShowStockCount(data.showStockCount === true);
          setAssistantSettings({
            salesAssistantEnabled: data.salesAssistantEnabled !== false,
            salesAssistantProductsEnabled: data.salesAssistantProductsEnabled !== false,
            salesAssistantServices: data.salesAssistantServices || [],
            salesAssistantAgentIds: data.salesAssistantAgentIds?.length
              ? data.salesAssistantAgentIds
              : (data.agents || []).filter((agent) => agent.isHot).slice(0, 2).map((agent) => agent._id),
            salesAssistantWelcomeMessage: data.salesAssistantWelcomeMessage || "",
            salesAssistantTone: data.salesAssistantTone || "friendly",
            salesAssistantHandoffTemplate: data.salesAssistantHandoffTemplate || "",
            salesAssistantUsageCount: data.salesAssistantUsageCount || 0,
            salesAssistantHandoffCount: data.salesAssistantHandoffCount || 0
          });
          setAgents(data.agents || []);
          setServices(data.services || []);
        }
      })
      .catch((error) => toast.error(error.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  const updateAssistantSetting = (field, value) => {
    setAssistantSettings((current) => ({ ...current, [field]: value }));
  };
  const toggleAgent = (agentId) => {
    const selected = assistantSettings.salesAssistantAgentIds;
    updateAssistantSetting(
      "salesAssistantAgentIds",
      selected.includes(agentId) ? selected.filter((id) => id !== agentId) : [...selected, agentId]
    );
  };
  const moveAgent = (agentId, direction) => {
    const selected = [...assistantSettings.salesAssistantAgentIds];
    const index = selected.indexOf(agentId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= selected.length) return;
    [selected[index], selected[nextIndex]] = [selected[nextIndex], selected[index]];
    updateAssistantSetting("salesAssistantAgentIds", selected);
  };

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
        body: JSON.stringify({
          whatsappPhone,
          enableOrderInvoiceJpg,
          showPrices,
          showStockCount,
          salesAssistantEnabled: assistantSettings.salesAssistantEnabled,
          salesAssistantProductsEnabled: assistantSettings.salesAssistantProductsEnabled,
          salesAssistantServices: assistantSettings.salesAssistantServices,
          salesAssistantAgentIds: assistantSettings.salesAssistantAgentIds,
          salesAssistantWelcomeMessage: assistantSettings.salesAssistantWelcomeMessage,
          salesAssistantTone: assistantSettings.salesAssistantTone,
          salesAssistantHandoffTemplate: assistantSettings.salesAssistantHandoffTemplate
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save settings");
      setWhatsappPhone(data.whatsappPhone);
      setEnableOrderInvoiceJpg(data.enableOrderInvoiceJpg !== false);
      setShowPrices(data.showPrices !== false);
      setShowStockCount(data.showStockCount === true);
      setAssistantSettings((current) => ({
        ...current,
        ...Object.fromEntries(Object.keys(current).map((field) => [field, data[field] ?? current[field]]))
      }));
      toast.success("Store and sales assistant settings saved");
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
        <p className="mt-2 text-sm text-slate-500">Manage store contacts, invoice exports, and the sales assistant experience.</p>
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
            <label className="mt-3 flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={assistantSettings.salesAssistantEnabled}
                disabled={loading || saving}
                onChange={(event) => updateAssistantSetting("salesAssistantEnabled", event.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">Enable the automated sales assistant</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">When paused, customers are told it is unavailable and can still hand off their request to the team.</span>
              </span>
            </label>
            <label className="mt-3 flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={assistantSettings.salesAssistantProductsEnabled}
                disabled={loading || saving}
                onChange={(event) => updateAssistantSetting("salesAssistantProductsEnabled", event.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">Use the product catalog</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">Turn off product lookup to route product enquiries to the selected agents.</span>
              </span>
            </label>
            <div className="mt-5">
              <h3 className="text-sm font-bold text-slate-900">Services the assistant can discuss</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {services.map((service) => (
                  <label key={service.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={assistantSettings.salesAssistantServices.includes(service.id)}
                      disabled={loading || saving}
                      onChange={(event) => updateAssistantSetting(
                        "salesAssistantServices",
                        event.target.checked
                          ? [...assistantSettings.salesAssistantServices, service.id]
                          : assistantSettings.salesAssistantServices.filter((id) => id !== service.id)
                      )}
                      className="h-4 w-4 accent-emerald-700"
                    />
                    {service.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <h3 className="text-sm font-bold text-slate-900">Hot-agent order and WhatsApp contacts</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">Select agents and use the arrows to set their display order. Contact numbers come from each agent profile.</p>
              <Link to="/admin/agents" className="mt-1 inline-block text-xs font-semibold text-emerald-700 hover:text-emerald-900">Manage agent names and WhatsApp contacts →</Link>
              <div className="mt-2 space-y-2">
                {agents.map((agent) => {
                  const selectedIndex = assistantSettings.salesAssistantAgentIds.indexOf(agent._id);
                  return (
                    <div key={agent._id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                      <input
                        type="checkbox"
                        aria-label={`Include ${agent.name}`}
                        checked={selectedIndex >= 0}
                        disabled={loading || saving}
                        onChange={() => toggleAgent(agent._id)}
                        className="h-4 w-4 accent-emerald-700"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-800">{agent.name}</p>
                        <p className="truncate text-xs text-slate-500">{agent.title || "Sales agent"} · {agent.phone || "No WhatsApp number"}</p>
                      </div>
                      {selectedIndex >= 0 && (
                        <div className="flex gap-1">
                          <button type="button" aria-label={`Move ${agent.name} up`} disabled={saving || selectedIndex === 0} onClick={() => moveAgent(agent._id, -1)} className="rounded border px-2 py-1 text-sm disabled:opacity-40">↑</button>
                          <button type="button" aria-label={`Move ${agent.name} down`} disabled={saving || selectedIndex === assistantSettings.salesAssistantAgentIds.length - 1} onClick={() => moveAgent(agent._id, 1)} className="rounded border px-2 py-1 text-sm disabled:opacity-40">↓</button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {!agents.length && !loading && <p className="text-sm text-slate-500">No active agents are available to configure.</p>}
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">
                Welcome message
                <textarea
                  maxLength={300}
                  rows={3}
                  disabled={loading || saving}
                  value={assistantSettings.salesAssistantWelcomeMessage}
                  onChange={(event) => updateAssistantSetting("salesAssistantWelcomeMessage", event.target.value)}
                  placeholder="Leave blank to use the default welcome."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:border-emerald-600"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Reply tone
                <select
                  disabled={loading || saving}
                  value={assistantSettings.salesAssistantTone}
                  onChange={(event) => updateAssistantSetting("salesAssistantTone", event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal"
                >
                  <option value="friendly">Friendly</option>
                  <option value="professional">Professional</option>
                </select>
                <span className="mt-1 block text-xs font-normal text-slate-500">Tone applies to generated assistant replies.</span>
              </label>
            </div>
            <label className="mt-4 block text-sm font-semibold text-slate-700">
              WhatsApp handoff template
              <textarea
                maxLength={900}
                rows={4}
                disabled={loading || saving}
                value={assistantSettings.salesAssistantHandoffTemplate}
                onChange={(event) => updateAssistantSetting("salesAssistantHandoffTemplate", event.target.value)}
                placeholder={"Hello Steve Computer Warehouse,\n{context}\nPlease help with this request."}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-normal outline-none focus:border-emerald-600"
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">Use {"{context}"} for the selected item, allowed price, quantity, and customer request. Leave blank for the default message.</span>
            </label>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assistant requests</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{assistantSettings.salesAssistantUsageCount}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Handoff offers</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{assistantSettings.salesAssistantHandoffCount}</p>
              </div>
            </div>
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
