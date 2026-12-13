import { useState } from "react";
import useAgentRoster from "../hooks/useAgentRoster";
import useStoreSettings from "../hooks/useStoreSettings";
import { availableAgentsFirst, buildSalesMessage, buildWhatsAppUrl, salesQuestions } from "../lib/salesChat";

const initialAnswers = {
  product: "",
  quantity: "1",
  needs: "",
  location: "",
  customerName: "",
  customerPhone: ""
};

const GuidedSalesChat = ({ open, initialProduct, onClose }) => {
  const agents = availableAgentsFirst(useAgentRoster());
  const { settings, loading: settingsLoading } = useStoreSettings();
  const [answers, setAnswers] = useState({ ...initialAnswers, product: initialProduct || "" });
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);

  if (!open) return null;

  const start = () => {
    setAnswers({ ...initialAnswers, product: initialProduct || "" });
    setStep(0);
    setStarted(true);
  };

  const updateAnswer = (event) => {
    const { name, value } = event.target;
    setAnswers((current) => ({ ...current, [name]: value }));
  };

  const continueChat = (event) => {
    event.preventDefault();
    const question = salesQuestions[step];
    if (!answers[question.key].trim()) return;
    setStep((current) => current + 1);
  };

  const waLink = (agent) => buildWhatsAppUrl(
    agent?.phone || settings.whatsappPhone,
    buildSalesMessage(answers, agent?.name)
  );
  const generalLink = buildWhatsAppUrl(settings.whatsappPhone, buildSalesMessage(answers, ""));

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

        {!started ? (
          <div className="p-6 sm:p-8">
            <div className="rounded-2xl bg-slate-50 p-5 text-sm leading-6 text-slate-600">
              Hi! I’ll ask a few quick questions and prepare a message with your requirements. You can then choose a live agent to continue on WhatsApp.
            </div>
            <button type="button" onClick={start} className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700">Start chat</button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 sm:p-6" aria-live="polite">
              <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">Hi! I’ll gather a few details so our team can help you faster.</p>
              {salesQuestions.slice(0, step).map((question) => (
                <div key={question.key} className="space-y-2">
                  <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">{question.prompt}</p>
                  <p className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-emerald-700 p-3 text-sm text-white">{answers[question.key]}</p>
                </div>
              ))}
              {step < salesQuestions.length ? (
                <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">{salesQuestions[step].prompt}</p>
              ) : (
                <p className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white p-3 text-sm text-slate-700 shadow-sm">Thanks, {answers.customerName}. Your summary is ready. Choose an available agent to continue on WhatsApp.</p>
              )}
            </div>

            {step < salesQuestions.length ? (
              <form onSubmit={continueChat} className="border-t border-slate-200 bg-white p-4 sm:p-5">
                <label htmlFor={`sales-answer-${salesQuestions[step].key}`} className="sr-only">{salesQuestions[step].prompt}</label>
                <div className="flex gap-2">
                  <input
                    id={`sales-answer-${salesQuestions[step].key}`}
                    autoFocus
                    required
                    min={salesQuestions[step].type === "number" ? "1" : undefined}
                    type={salesQuestions[step].type || "text"}
                    name={salesQuestions[step].key}
                    value={answers[salesQuestions[step].key]}
                    onChange={updateAnswer}
                    placeholder={salesQuestions[step].placeholder}
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600"
                  />
                  <button type="submit" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">Next</button>
                </div>
                <p className="mt-2 text-right text-xs text-slate-400">Question {step + 1} of {salesQuestions.length}</p>
              </form>
            ) : (
              <div className="border-t border-slate-200 bg-white p-4 sm:p-5">
                {agents.length ? (
                  <div className="space-y-2">
                    {agents.map((agent) => (
                      waLink(agent) ? (
                        <a key={agent._id} href={waLink(agent)} target="_blank" rel="noopener noreferrer" onClick={onClose} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 transition hover:border-emerald-400 hover:bg-emerald-50">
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
                  <a href={generalLink} target="_blank" rel="noopener noreferrer" onClick={onClose} className="mt-3 block rounded-xl bg-emerald-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-700">
                    {agents.length ? "Message the store instead" : "Continue on WhatsApp"}
                  </a>
                ) : (
                  <p role="alert" className="mt-3 text-sm text-rose-700">{settingsLoading ? "Loading store contact…" : "The store WhatsApp number is unavailable. Please try again later."}</p>
                )}
                <button type="button" onClick={() => setStep(salesQuestions.length - 1)} className="mt-3 w-full rounded-xl px-4 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50">Review my phone number</button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default GuidedSalesChat;
