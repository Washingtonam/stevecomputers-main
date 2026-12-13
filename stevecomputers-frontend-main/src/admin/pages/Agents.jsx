import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiUrl } from "../../lib/api";

const emptyForm = {
  name: "",
  phone: "",
  title: "Customer support",
  email: "",
  password: "",
  isHot: false,
  isActive: true,
  isOnline: true
};

const Agents = () => {
  const [agents, setAgents] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const token = localStorage.getItem("token");

  const fetchAgents = useCallback(async () => {
    try {
      const response = await fetch(apiUrl("/api/agents"), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load agents");
      setAgents(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    Promise.resolve().then(fetchAgents);
  }, [fetchAgents]);

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const saveAgent = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (!payload.email) delete payload.email;
      const response = await fetch(apiUrl(editingId ? `/api/agents/${editingId}` : "/api/agents"), {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save agent");
      toast.success(editingId ? "Agent updated" : "Agent added");
      setForm(emptyForm);
      setEditingId(null);
      await fetchAgents();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const editAgent = (agent) => {
    setEditingId(agent._id);
    setForm({
      name: agent.name,
      phone: agent.phone || "",
      title: agent.title || "Customer support",
      email: agent.email || "",
      password: "",
      isHot: agent.isHot,
      isActive: agent.isActive,
      isOnline: agent.isOnline
    });
  };

  const toggleAgent = async (agent, field) => {
    try {
      const response = await fetch(apiUrl(`/api/agents/${agent._id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ [field]: !agent[field] })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update agent");
      await fetchAgents();
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Team Administration</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-950">Agent management</h1>
          <p className="mt-2 text-sm text-slate-500">Manage the roster, availability, hot agents, and staff inbox access.</p>
        </div>
        <div className="rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-slate-200">
          <span className="text-2xl font-bold">{agents.length}</span>
          <span className="ml-2 text-sm text-slate-500">team members</span>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.8fr)]">
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Team roster</h2>
              <p className="mt-1 text-sm text-slate-500">Only active agents appear on the public storefront.</p>
            </div>
          </div>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading agents…</p>
          ) : agents.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No agents yet. Add your first team member.</p>
          ) : (
            <div className="space-y-3">
              {agents.map((agent) => (
                <article key={agent._id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{agent.name}</h3>
                        {agent.isHot && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Hot agent</span>}
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${agent.isOnline ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                          {agent.isOnline ? "Online" : "Away"}
                        </span>
                        {!agent.isActive && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">Hidden</span>}
                      </div>
                      <p className="mt-1 text-sm text-slate-500">{agent.phone || "Phone number needed"} · {agent.title}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {agent.hasLogin
                          ? `Login: ${agent.email}${agent.linkedRole && agent.linkedRole !== "agent" ? ` · linked ${agent.linkedRole} account` : ""}`
                          : "Roster only · no login linked"}
                      </p>
                    </div>
                    <button onClick={() => editAgent(agent)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">Edit</button>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <button onClick={() => toggleAgent(agent, "isOnline")} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                      Mark {agent.isOnline ? "away" : "online"}
                    </button>
                    <button onClick={() => toggleAgent(agent, "isHot")} className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100">
                      {agent.isHot ? "Remove hot status" : "Mark hot agent"}
                    </button>
                    <button onClick={() => toggleAgent(agent, "isActive")} className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                      {agent.isActive ? "Hide from storefront" : "Activate agent"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="h-fit rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <h2 className="text-lg font-bold text-slate-900">{editingId ? "Edit team member" : "Add a team member"}</h2>
          <p className="mt-1 text-sm text-slate-500">Leave both login fields blank for a roster-only agent. Use a new email and password to create an agent login, or enter an existing admin/super-admin email and leave password blank to link that account without changing its role.</p>
          <form onSubmit={saveAgent} className="mt-5 space-y-4">
            <label className="block text-sm font-medium text-slate-700">Full name
              <input required name="name" value={form.name} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Phone number
              <input name="phone" value={form.phone} onChange={updateField} placeholder="e.g. 08012345678" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Role / title
              <input name="title" value={form.title} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">Agent login email or existing staff email
                <input type="email" name="email" value={form.email} onChange={updateField} placeholder="Optional" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
              </label>
              <label className="block text-sm font-medium text-slate-700">{editingId ? "New password" : "Inbox password"}
                <input type="password" name="password" value={form.password} onChange={updateField} minLength={8} autoComplete="new-password" placeholder={editingId ? "Leave blank to keep current" : "At least 8 characters"} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
              </label>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-3 rounded-xl bg-slate-50 p-4">
              {[
                ["isHot", "Hot agent"],
                ["isOnline", "Online now"],
                ["isActive", "Active on storefront"]
              ].map(([field, label]) => (
                <label key={field} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name={field} checked={form[field]} onChange={updateField} className="h-4 w-4 accent-blue-700" />
                  {label}
                </label>
              ))}
            </div>
            <button disabled={saving} className="w-full rounded-lg bg-slate-950 px-4 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
              {saving ? "Saving…" : editingId ? "Save changes" : "Add agent"}
            </button>
            {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="w-full rounded-lg border border-slate-300 px-4 py-2.5 font-medium text-slate-700 hover:bg-slate-50">Cancel editing</button>}
          </form>
        </section>
      </div>
    </div>
  );
};

export default Agents;
