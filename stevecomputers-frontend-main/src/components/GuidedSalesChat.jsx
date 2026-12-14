import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useAgentRoster from "../hooks/useAgentRoster";
import useStoreSettings from "../hooks/useStoreSettings";
import { apiUrl } from "../lib/api";
import {
  buildWhatsAppUrl,
  personalizeAgentMessage,
  TEAM_INQUIRY_PREFILL_KEY
} from "../lib/salesChat";

const hotAgentPreferences = [
  { id: "madam-steve", name: "Madam Steve", phone: "2348063215473" },
  { id: "mr-paul", name: "Mr. Paul", phone: "2348178257963" }
];

const createWelcomeMessage = (product, agentName, customMessage = "") => ({
  role: "assistant",
  content: customMessage.trim()
    ? customMessage.trim()
    : agentName
    ? `You selected ${agentName}. I can help with your request and keep the context together. What would you like to do next?`
    : product
      ? `Hi! I can help check catalog details for ${product}, compare options, or answer questions about our services. What would you like to know?`
      : "Hi! Ask me about products, bundles, or our POS, CCTV, repair, and training services. I’ll check the catalog and guide you to the right next step."
});

const GuidedSalesChat = ({ open, initialProduct, initialAgent = "", carryover = null, onClose }) => {
  const agentRoster = useAgentRoster();
  const { settings, loading: settingsLoading } = useStoreSettings();
  const configuredAgents = (settings.salesAssistantAgentIds || [])
    .map((agentId) => agentRoster.find((agent) => String(agent._id || agent.id) === agentId))
    .filter(Boolean)
    .map((agent) => ({
      id: String(agent._id || agent.id),
      name: agent.name,
      title: agent.title || "Customer support",
      isOnline: Boolean(agent.isOnline),
      phone: agent.phone || ""
    }));
  const hotAgents = configuredAgents.length
    ? configuredAgents
    : hotAgentPreferences.map((preferred) => {
    const profile = agentRoster.find((agent) =>
      agent.name.trim().toLowerCase() === preferred.name.toLowerCase()
    );
    return {
      ...preferred,
      title: profile?.title || "Customer support",
      isOnline: Boolean(profile?.isOnline),
      phone: profile?.phone || preferred.phone
    };
  });
  const selectedAgent = hotAgents.find((agent) => agent.id === initialAgent)
    || hotAgentPreferences.find((agent) => agent.id === initialAgent);
  const [messages, setMessages] = useState(() => {
    const previousMessages = Array.isArray(carryover?.messages) ? carryover.messages : [];
    if (!previousMessages.length) return [createWelcomeMessage(initialProduct, selectedAgent?.name)];
    return [
      ...previousMessages.slice(-18),
      {
        role: "assistant",
        content: `Your request is carried over${selectedAgent ? ` for ${selectedAgent.name}` : ""}. Continue here, or use the agent actions below.`
      }
    ];
  });
  const [items, setItems] = useState(() => Array.isArray(carryover?.items) ? carryover.items : []);
  const [lastOptions, setLastOptions] = useState(() => carryover?.lastOptions || {});
  const [draft, setDraft] = useState(initialProduct ? `I'm interested in ${initialProduct}. ` : "");
  const [handoffMessage, setHandoffMessage] = useState(() => carryover?.summary || "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messageEndRef = useRef(null);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, sending]);

  if (!open) return null;

  const visibleMessages = !carryover?.messages?.length
    && messages.length === 1
    && messages[0].role === "assistant"
    && (settings.salesAssistantWelcomeMessage?.trim() || selectedAgent?.name)
    ? [createWelcomeMessage(initialProduct, selectedAgent?.name, settings.salesAssistantWelcomeMessage)]
    : messages;

  const sendMessage = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    const nextMessages = [...visibleMessages, { role: "user", content: text }];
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
    agent.phone || settings.whatsappPhone,
    personalizeAgentMessage(handoffMessage, agent.name)
  );
  const storeLink = buildWhatsAppUrl(settings.whatsappPhone, handoffMessage);
  const createCarryover = (agentId) => ({
    messages,
    items,
    lastOptions,
    summary: handoffMessage,
    activeAgent: agentId
  });
  const saveTeamInquiry = () => {
    try {
      sessionStorage.setItem(TEAM_INQUIRY_PREFILL_KEY, handoffMessage);
    } catch (storageError) {
      console.error("Unable to preserve sales chat context for team enquiry", storageError);
    }
  };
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
            <h2 id="guided-chat-title" className="mt-1 text-xl font-bold">{selectedAgent ? `Continue with ${selectedAgent.name}` : "How can I help?"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close chat" className="rounded-full px-2 py-1 text-2xl leading-none text-slate-300 hover:bg-white/10 hover:text-white">×</button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 sm:p-6" aria-live="polite">
          {visibleMessages.map((message, index) => (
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
            <p className="text-sm font-semibold text-slate-800">Hot agents — choose live chat or WhatsApp. Your request is included:</p>
            {hotAgents.map((agent) => (
              <article key={agent.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{agent.name}</p>
                    <p className="text-xs text-slate-500">{agent.title} · Hot agent</p>
                  </div>
                  <span className={`text-xs font-semibold ${agent.isOnline ? "text-emerald-700" : "text-slate-500"}`}>
                    {agent.isOnline ? "Online now" : "WhatsApp available"}
                  </span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link
                    to={`/?salesChat=1&newSession=1&agent=${agent.id}`}
                    state={{ salesChatCarryover: createCarryover(agent.id) }}
                    className="rounded-lg bg-emerald-600 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-emerald-700"
                  >
                    Chat with {agent.name}
                  </Link>
                  <a
                    href={handoffLink(agent)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-emerald-200 px-3 py-2.5 text-center text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                  >
                    Send WhatsApp message to {agent.name}
                  </a>
                </div>
              </article>
            ))}
            <a
              href="/?teamInquiry=1#inquiry"
              onClick={saveTeamInquiry}
              className="block rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-slate-800"
            >
              Message the whole online team · Madam Steve, Mr. Paul, Mr. Washington
            </a>
            {storeLink && (
              <a href={storeLink} target="_blank" rel="noopener noreferrer" className="block text-center text-xs font-semibold text-emerald-700 hover:text-emerald-900">
                Send the summary to the store WhatsApp
              </a>
            )}
            {settingsLoading && <p className="text-sm text-slate-500">Loading store contact…</p>}
            {!storeLink && !settingsLoading && hotAgents.every((agent) => !agent.phone) && (
              <p role="alert" className="text-sm text-rose-700">No agent WhatsApp contact is available. Please message the online team.</p>
            )}
            <p className="text-xs text-slate-500">WhatsApp opens with your summary; live-chat and team actions keep the context attached.</p>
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
              onKeyDown={(event) => {
                if (
                  event.key !== "Enter"
                  || event.shiftKey
                  || event.nativeEvent.isComposing
                  || event.nativeEvent.keyCode === 229
                ) return;
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }}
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
