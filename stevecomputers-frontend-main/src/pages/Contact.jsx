import { useState } from "react";
import { apiUrl } from "../lib/api";
import toast from "react-hot-toast";
import CustomerConversation from "../components/CustomerConversation";
import { clearInquiryAccess, getInquiryAccess, saveInquiryAccess } from "../lib/inquiryAccess";
import useAgentRoster from "../hooks/useAgentRoster";
import { PageSeo } from "../components/Seo";

const whatsappNumber = (phone) => {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
};

const callNumber = (phone) => {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `+234${digits.slice(1)}` : `+${digits}`;
};

const Contact = () => {
  const agents = useAgentRoster();
  const [form, setForm] = useState({ name: "", email: "", phone: "", type: "message", message: "" });
  const [sending, setSending] = useState(false);
  const [inquiryAccess, setInquiryAccess] = useState(getInquiryAccess);

  const submitInquiry = async (event) => {
    event.preventDefault();
    setSending(true);
    try {
      const response = await fetch(apiUrl("/api/inquiries"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send your message");
      const access = { id: data.inquiryId, token: data.accessToken };
      saveInquiryAccess(access);
      setInquiryAccess(access);
      setForm({ name: "", email: "", phone: "", type: "message", message: "" });
      toast.success(data.message);
    } catch (error) {
      toast.error(error.message || "Unable to send your message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageSeo
        title="Contact Steve Computer Warehouse | Benin City"
        description="Contact Steve Computer Warehouse in Benin City about computer products, prices, repairs and technology services."
      />
      <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Steve Computer Warehouse</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Talk to the team</h1>
        <p className="mt-2 text-slate-600">Ask about products, prices, repairs, audits, or any of our services.</p>

        <div className="mt-8 grid gap-7 md:grid-cols-[0.85fr_1.15fr]">
          <section className="h-fit rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-3">
              <div><h2 className="text-lg font-bold text-slate-900">Meet the team</h2><p className="mt-1 text-sm text-slate-500">Contact an agent directly or message everyone online.</p></div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{agents.filter((agent) => agent.isOnline).length} online</span>
            </div>
            <div className="mt-5 space-y-3">
              {agents.map((agent) => {
                const waPhone = whatsappNumber(agent.phone || "");
                const phone = callNumber(agent.phone || "");
                return (
                  <article key={agent._id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div><h3 className="font-semibold text-slate-900">{agent.name}{agent.isHot ? " ★" : ""}</h3><p className="mt-1 text-xs text-slate-500">{agent.title}</p></div>
                      <span className={`text-xs font-semibold ${agent.isOnline ? "text-emerald-700" : "text-slate-400"}`}>{agent.isOnline ? "● Online" : "Away"}</span>
                    </div>
                    {waPhone ? (
                      <div className="mt-3 flex gap-2">
                        <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">WhatsApp</a>
                        <a href={`tel:${phone}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Call</a>
                      </div>
                    ) : <p className="mt-3 text-xs text-slate-500">Phone contact coming soon</p>}
                  </article>
                );
              })}
              {agents.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Send the team an enquiry using the form.</p>}
            </div>
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Send an enquiry</h2>
            <p className="mt-1 text-sm text-slate-500">Your message is routed to every active agent who is online.</p>
            {inquiryAccess ? (
              <CustomerConversation
                access={inquiryAccess}
                onClose={() => {
                  clearInquiryAccess();
                  setInquiryAccess(null);
                }}
              />
            ) : (
              <form onSubmit={submitInquiry} className="mt-5 space-y-4">
                <label className="block text-sm font-medium text-slate-700">Your name
                  <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">Phone
                    <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="080…" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Email <span className="font-normal text-slate-400">(optional)</span>
                    <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
                  </label>
                </div>
                <label className="block text-sm font-medium text-slate-700">Enquiry type
                  <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500">
                    <option value="message">General message</option><option value="price-check">Check a product price</option><option value="service">Repair or service request</option>
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">Message
                  <textarea required maxLength={3000} rows={5} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="How can we help?" className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-500" />
                </label>
                <button disabled={sending} className="w-full rounded-lg bg-slate-950 px-5 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{sending ? "Sending…" : "Send to the online team"}</button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Contact;
