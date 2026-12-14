import { useEffect, useRef, useState } from "react";
import useAgentRoster from "../hooks/useAgentRoster";
import useStoreSettings from "../hooks/useStoreSettings";
import { apiUrl } from "../lib/api";
import { availableAgentsFirst, buildWhatsAppUrl } from "../lib/salesChat";

const createWelcomeMessage = (product) => ({
  role: "assistant",
  content: product
    ? `Hi! I can help check catalog details for ${product}, compare options, or answer questions about our services. What would you like to know?`
    : "Hi! Ask me about products, bundles, or our POS, CCTV, repair, and training services. I’ll check the catalog and guide you to the right next step."
});

const GuidedSalesChat = ({ open, initialProduct, onClose }) => {
  const agents = availableAgentsFirst(useAgentRoster());
  const { settings, loading: settingsLoading } = useStoreSettings();
  const [messages, setMessages] = useState(() => [createWelcomeMessage(initialProduct)]);
  const [items, setItems] = useState([]);
  const [lastOptions, setLastOptions] = useState({});
  const [draft, setDraft] = useState(initialProduct ? `I'm interested in ${initialProduct}. ` : "");
  const [handoffMessage, setHandoffMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messageEndRef = useRef(null);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, sending]);

  if (!open) return null;

  const sendMessage = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    const nextMessages = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setDraft("");
    setError("");
    setHandoffMessage("");
    setSending(true);

    try {
      const response = await fetch(apiUrl("/api/sales-chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-20), items, lastOptions })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to reach the sales assistant.");
      if (typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error("The sales assistant returned an empty reply. Please try again.");
      }

      setMessages((current) => [...current, { role: "assistant", content: data.reply }]);
      setHandoffMessage(typeof data.handoff === "string" ? data.handoff : "");
      setItems(Array.isArray(data.items) ? data.items : []);
      setLastOptions(data.lastOptions && typeof data.lastOptions === "object" ? data.lastOptions : {});
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  };

  const handoffLink = (agent) => buildWhatsAppUrl(
    agent?.phone || settings.whatsappPhone,
    handoffMessage
  );
  const storeLink = buildWhatsAppUrl(settings.whatsappPhone, handoffMessage);
  const fallbackTranscript = messages
    .slice(-8)
    .map((message) => `${message.role === "user" ? "Customer" : "Assistant"}: ${message.content}`)
    .join("\n")
    .slice(-4000);
  const fallbackLink = error
    ? buildWhatsAppUrl(settings.whatsappPhone, `Hello, I need help with my sales enquiry.\n\nRecent conversation:\n${fallbackTranscript}`)
    : "";

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/60 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="guided-chat-title" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 bg-slate-950 px-5 py-5 text-white sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Steve Computers · Sales assistant</p>
            <h2 id="guided-chat-title" className="mt-1 text-xl font-bold">How can I help?</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close chat" className="rounded-full px-2 py-1 text-2xl leading-none text-slate-300 hover:bg-white/10 hover:text-white">×</button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 sm:p-6" aria-live="polite">
          {messages.map((message, index) => (
            <p
              key={`${message.role}-${index}`}
              className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-3 text-sm shadow-sm ${
                message.role === "user"
                  ? "ml-auto rounded-tr-sm bg-emerald-700 text-white"
                  : "rounded-tl-sm bg-white text-slate-700"
              }`}
            >
              {message.content}
            </p>
          ))}
          {sending && <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-500 shadow-sm">Checking that for you…</p>}
          {error && (
            <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              <p role="alert">{error}</p>
              {fallbackLink && (
                <a href={fallbackLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold underline">
                  Continue with the store on WhatsApp
                </a>
              )}
            </div>
          )}
          <div ref={messageEndRef} />
        </div>

        {handoffMessage && (
          <div className="space-y-2 border-t border-slate-200 bg-white p-4 sm:px-5">
            <p className="text-sm font-semibold text-slate-800">Your summary is ready. Choose a WhatsApp contact to send it:</p>
            {agents.map((agent) => (
              handoffLink(agent) && (
                <a key={agent._id} href={handoffLink(agent)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 transition hover:border-emerald-400 hover:bg-emerald-50">
                  <span>
                    <span className="block font-semibold text-slate-900">{agent.name}</span>
                    <span className="text-xs text-slate-500">{agent.isHot ? "Hot agent · first in line" : agent.title || "Customer support"} · Online</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-emerald-700">Send on WhatsApp →</span>
                </a>
              )
            ))}
            {storeLink ? (
              <a href={storeLink} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-emerald-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-700">
                {agents.length ? "Send to the store instead" : "Send to the store on WhatsApp"}
              </a>
            ) : settingsLoading ? (
              <p className="text-sm text-slate-500">Loading store contact…</p>
            ) : (
              <p role="alert" className="text-sm text-rose-700">The store WhatsApp number is unavailable. Please try again later.</p>
            )}
            <p className="text-xs text-slate-500">Nothing is sent until you choose a contact and confirm in WhatsApp.</p>
          </div>
        )}

        <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-4 sm:p-5">
          <label htmlFor="sales-chat-message" className="sr-only">Your message</label>
          <div className="flex items-end gap-2">
            <textarea
              id="sales-chat-message"
              autoFocus
              maxLength={2000}
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask a question or tell us what you need…"
              className="min-w-0 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600"
            />
            <button type="submit" disabled={sending || !draft.trim()} className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
          <p className="mt-2 text-right text-xs text-slate-400">
            {settings.showPrices === false
              ? "Short answers. Ask for a sales assistant to confirm current prices."
              : "Short answers. Current prices from the catalog."}
          </p>
        </form>
      </section>
    </div>
  );
};

export default GuidedSalesChat;
