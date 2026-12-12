import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiUrl } from "../lib/api";

const CustomerConversation = ({ access, onClose }) => {
  const [conversation, setConversation] = useState(null);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadConversation = useCallback(async () => {
    const response = await fetch(apiUrl(`/api/inquiries/public/${access.id}`), {
      headers: { "X-Inquiry-Access-Token": access.token }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Unable to load your conversation");
    setConversation(data);
  }, [access.id, access.token]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        await loadConversation();
      } catch (error) {
        if (active) toast.error(error.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const interval = window.setInterval(() => {
      loadConversation().catch((error) => toast.error(error.message));
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [loadConversation]);

  const sendReply = async (event) => {
    event.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      const response = await fetch(apiUrl(`/api/inquiries/public/${access.id}/replies`), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Inquiry-Access-Token": access.token
        },
        body: JSON.stringify({ message: reply })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send your reply");
      setConversation(data);
      setReply("");
      toast.success("Your reply was sent to the team");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-emerald-200 sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Private conversation</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950">Your enquiry thread</h2>
          <p className="mt-1 text-sm text-slate-500">Replies refresh automatically. Keep this browser session open to return to this conversation.</p>
        </div>
        {onClose && <button onClick={onClose} className="text-sm font-semibold text-slate-500 hover:text-slate-900">Close</button>}
      </div>

      <div className="mt-5 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
        {loading ? <p className="text-sm text-slate-500">Loading conversation…</p> :
          !conversation ? <p className="text-sm text-slate-500">Your conversation could not be loaded.</p> : (
            <>
              <article className="max-w-2xl rounded-xl bg-white p-3 shadow-sm">
                <p className="mb-1 text-xs font-semibold text-slate-500">You</p>
                <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{conversation.message}</p>
              </article>
              {conversation.replies?.map((item, index) => {
                const fromCustomer = item.senderType === "customer";
                return (
                  <article key={`${item.createdAt}-${index}`} className={`max-w-2xl rounded-xl p-3 shadow-sm ${fromCustomer ? "bg-white" : "ml-auto bg-blue-700 text-white"}`}>
                    <p className={`mb-1 text-xs font-semibold ${fromCustomer ? "text-slate-500" : "text-blue-100"}`}>{fromCustomer ? "You" : item.senderName}</p>
                    <p className="whitespace-pre-wrap text-sm leading-6">{item.message}</p>
                  </article>
                );
              })}
            </>
          )}
      </div>

      <form onSubmit={sendReply} className="mt-4 flex items-end gap-3">
        <label htmlFor="customer-thread-reply" className="sr-only">Reply to the team</label>
        <textarea id="customer-thread-reply" rows={2} maxLength={3000} required value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply to the team…" className="min-h-12 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500" />
        <button disabled={sending || !reply.trim()} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{sending ? "Sending…" : "Reply"}</button>
      </form>
    </section>
  );
};

export default CustomerConversation;
