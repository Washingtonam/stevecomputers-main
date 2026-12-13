import { useEffect, useMemo, useState } from "react";
import useAgentRoster from "../hooks/useAgentRoster";
import useStoreSettings from "../hooks/useStoreSettings";
import { apiUrl } from "../lib/api";
import { formatNaira } from "../lib/currency";
import {
  availableAgentsFirst,
  buildSalesMessage,
  buildWhatsAppUrl,
  businessDictionary,
  createSalesSession,
  getSalesSuggestions,
  readSalesSession,
  salesQuestions,
  saveSalesSession
} from "../lib/salesChat";

const GuidedSalesChat = ({ open, initialProduct, newSession = false, onClose }) => {
  const agents = availableAgentsFirst(useAgentRoster());
  const { settings, loading: settingsLoading } = useStoreSettings();
  const [session, setSession] = useState(() => newSession
    ? createSalesSession(initialProduct || "")
    : readSalesSession(initialProduct || ""));
  const [products, setProducts] = useState([]);
  const currentQuestion = salesQuestions[Math.min(session.step, salesQuestions.length - 1)];
  const currentInput = currentQuestion ? session.answers[currentQuestion.key] : "";
  const suggestionInput = [session.answers.product, session.answers.needs, currentInput].filter(Boolean).join(" ");
  const suggestions = useMemo(() => getSalesSuggestions(suggestionInput, products), [suggestionInput, products]);
  const canSuggest = ["product", "needs"].includes(currentQuestion?.key);

  useEffect(() => {
    saveSalesSession(session);
  }, [session]);

  useEffect(() => {
    if (!open || products.length) return undefined;
    let active = true;
    fetch(apiUrl("/api/products"))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load current product offers");
        const catalog = Array.isArray(data.products) ? data.products : data;
        if (active && Array.isArray(catalog)) setProducts(catalog);
      })
      .catch((error) => {
        if (active) console.error(error);
      });

    return () => { active = false; };
  }, [open, products.length]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSession((current) => ({
        ...current,
        detectedTopic: suggestions.detectedTopic,
        suggestedPrompts: suggestions.suggestedPrompts,
        autofillDraft: suggestions.autofillDraft,
        lastQuotedOffer: suggestions.lastQuotedOffer
      }));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [suggestions]);

  if (!open) return null;

  const start = () => setSession((current) => ({ ...current, started: true }));

  const updateAnswer = (event) => {
    const { name, value } = event.target;
    setSession((current) => {
      const answers = { ...current.answers, [name]: value };
      const context = [answers.product, answers.needs, value].filter(Boolean).join(" ");
      const next = getSalesSuggestions(context, products);
      return {
        ...current,
        answers,
        ...(name === "product" || name === "needs" ? next : {})
      };
    });
  };

  const continueChat = (event) => {
    event.preventDefault();
    if (!currentQuestion || (!currentQuestion.optional && !session.answers[currentQuestion.key].trim())) return;
    setSession((current) => ({ ...current, step: current.step + 1 }));
  };

  const selectPrompt = (prompt, append = false) => {
    if (!currentQuestion) return;
    setSession((current) => {
      const currentValue = current.answers[currentQuestion.key];
      const value = append && currentValue ? `${currentValue.trim()} ${prompt}` : prompt;
      const answers = { ...current.answers, [currentQuestion.key]: value };
      const next = getSalesSuggestions([answers.product, answers.needs].filter(Boolean).join(" "), products);
      return { ...current, answers, selectedPrompt: prompt, ...next };
    });
  };

  const applyDraft = () => {
    const topic = businessDictionary.find((entry) => entry.id === suggestions.detectedTopic);
    setSession((current) => ({
      ...current,
      answers: {
        ...current.answers,
        product: current.answers.product || topic?.label || "Computer product or service",
        needs: suggestions.autofillDraft
      },
      selectedPrompt: suggestions.autofillDraft,
      detectedTopic: suggestions.detectedTopic,
      suggestedPrompts: suggestions.suggestedPrompts,
      autofillDraft: suggestions.autofillDraft,
      lastQuotedOffer: suggestions.lastQuotedOffer
    }));
  };

  const waLink = (agent) => buildWhatsAppUrl(
    agent?.phone || settings.whatsappPhone,
    buildSalesMessage(session.answers, agent?.name, { ...session, activeAgent: agent?.name || "" })
  );
  const generalLink = buildWhatsAppUrl(
    settings.whatsappPhone,
    buildSalesMessage(session.answers, "", { ...session, activeAgent: "" })
  );

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/60 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="guided-chat-title" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 bg-slate-950 px-5 py-5 text-white sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Steve Computers · Sales assistant</p>
            <h2 id="guided-chat-title" className="mt-1 text-xl font-bold">Let’s find the right option</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close chat" className="rounded-full px-2 py-1 text-2xl leading-none text-slate-300 hover:bg-white/10 hover:text-white">×</button>
        </header>

        {!session.started ? (
          <div className="p-6 sm:p-8">
            <div className="rounded-2xl bg-slate-50 p-5 text-sm leading-6 text-slate-600">
              I’ll help you narrow down the right product or service, then prepare a useful summary for an online agent. No phone number needed before we connect you on WhatsApp.
            </div>
            <button type="button" onClick={start} className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700">Start chat</button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 sm:p-6" aria-live="polite">
              <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">Hi! I’ll gather a few details so our team can help you faster.</p>
              {salesQuestions.slice(0, session.step).map((question) => (
                <div key={question.key} className="space-y-2">
                  <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">{question.prompt}</p>
                  <p className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-emerald-700 p-3 text-sm text-white">{session.answers[question.key] || (question.optional ? "Skipped" : "")}</p>
                </div>
              ))}
              {session.step < salesQuestions.length ? (
                <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">{salesQuestions[session.step].prompt}</p>
              ) : (
                <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">Thanks{session.answers.customerName ? `, ${session.answers.customerName}` : ""}. Your request is ready. Choose an online agent to send it on WhatsApp; hot agents appear first.</p>
              )}
            </div>

            {session.step < salesQuestions.length ? (
              <form onSubmit={continueChat} className="border-t border-slate-200 bg-white p-4 sm:p-5">
                <label htmlFor={`sales-answer-${currentQuestion.key}`} className="sr-only">{currentQuestion.prompt}</label>
                <div className="flex items-start gap-2">
                  {currentQuestion.key === "needs" ? (
                    <textarea
                      id={`sales-answer-${currentQuestion.key}`}
                      autoFocus
                      required={!currentQuestion.optional}
                      name={currentQuestion.key}
                      value={currentInput}
                      onChange={updateAnswer}
                      placeholder={currentQuestion.placeholder}
                      rows={3}
                      className="min-w-0 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600"
                    />
                  ) : (
                    <input
                      id={`sales-answer-${currentQuestion.key}`}
                      autoFocus
                      required={!currentQuestion.optional}
                      min={currentQuestion.type === "number" ? "1" : undefined}
                      type={currentQuestion.type || "text"}
                      name={currentQuestion.key}
                      value={currentInput}
                      onChange={updateAnswer}
                      placeholder={currentQuestion.placeholder}
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600"
                    />
                  )}
                  <button type="submit" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">Next</button>
                </div>

                {currentQuestion.optional && (
                  <button type="button" onClick={() => setSession((current) => ({ ...current, step: current.step + 1 }))} className="mt-2 text-xs font-medium text-slate-500 hover:text-slate-700">Skip this question</button>
                )}

                {canSuggest && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Quick prompts · tap to use, + to add</p>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.suggestedPrompts.map((prompt) => (
                          <span key={prompt} className="inline-flex max-w-full items-center overflow-hidden rounded-full border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
                            <button type="button" onClick={() => selectPrompt(prompt)} className="px-3 py-2 text-left hover:bg-emerald-100">{prompt}</button>
                            <button type="button" aria-label={`Append ${prompt}`} onClick={() => selectPrompt(prompt, true)} className="border-l border-emerald-200 px-2 py-2 font-bold hover:bg-emerald-100">+</button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {suggestions.lastQuotedOffer && (
                      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                        {suggestions.lastQuotedOffer.source === "catalog" ? "Current catalog match" : "Example price from your prompt"}: <strong>{suggestions.lastQuotedOffer.label}</strong>
                        {suggestions.lastQuotedOffer.price ? ` · ${formatNaira(suggestions.lastQuotedOffer.price)}` : ""}
                        {" — please confirm availability and current price."}
                      </p>
                    )}

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Auto-fill draft</p>
                      <p className="mt-1 text-sm leading-5 text-slate-700">{suggestions.autofillDraft}</p>
                      <button type="button" onClick={applyDraft} className="mt-2 text-xs font-semibold text-emerald-700 hover:text-emerald-900">Use this draft in my request</button>
                    </div>
                  </div>
                )}
                <p className="mt-2 text-right text-xs text-slate-400">Question {session.step + 1} of {salesQuestions.length}</p>
              </form>
            ) : (
              <div className="border-t border-slate-200 bg-white p-4 sm:p-5">
                {agents.length ? (
                  <div className="space-y-2">
                    {agents.map((agent) => (
                      waLink(agent) ? (
                        <a key={agent._id} href={waLink(agent)} target="_blank" rel="noopener noreferrer" onClick={() => setSession((current) => ({ ...current, activeAgent: agent.name }))} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 transition hover:border-emerald-400 hover:bg-emerald-50">
                          <span>
                            <span className="block font-semibold text-slate-900">{agent.name}</span>
                            <span className="text-xs text-slate-500">{agent.isHot ? "Hot agent · first in line" : agent.title || "Customer support"} · Online</span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold text-emerald-700">Continue →</span>
                        </a>
                      ) : (
                        <button key={agent._id} type="button" disabled className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left opacity-50">
                          <span className="font-semibold text-slate-900">{agent.name}</span>
                          <span className="text-xs text-slate-500">Contact unavailable</span>
                        </button>
                      )
                    ))}
                  </div>
                ) : (
                  <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">No live agents are online right now. You can still send your request to the store WhatsApp line.</p>
                )}
                {generalLink ? (
                  <a href={generalLink} target="_blank" rel="noopener noreferrer" onClick={() => setSession((current) => ({ ...current, activeAgent: "" }))} className="mt-3 block rounded-xl bg-emerald-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-700">
                    {agents.length ? "Message the store instead" : "Continue on WhatsApp"}
                  </a>
                ) : (
                  <p role="alert" className="mt-3 text-sm text-rose-700">{settingsLoading ? "Loading store contact…" : "The store WhatsApp number is unavailable. Please try again later."}</p>
                )}
                <button type="button" onClick={() => setSession(createSalesSession())} className="mt-1 w-full rounded-xl px-4 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50">Start a new request</button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default GuidedSalesChat;
