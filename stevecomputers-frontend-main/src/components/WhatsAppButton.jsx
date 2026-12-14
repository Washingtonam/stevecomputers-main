import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import GuidedSalesChat from "./GuidedSalesChat";

const WhatsAppButton = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showPopup, setShowPopup] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatSession, setChatSession] = useState(0);

  const hideRoutes = ["/cart", "/checkout", "/login", "/register"];
  const isAdmin = location.pathname.startsWith("/admin") || location.pathname.startsWith("/agent");
  const shouldHide = hideRoutes.includes(location.pathname);
  const params = new URLSearchParams(location.search);
  const initialProduct = params.get("salesChat") === "1" ? params.get("product") || "" : "";
  const isChatRequested = params.get("salesChat") === "1";
  const startsNewSession = params.get("newSession") === "1";
  const initialAgent = params.get("agent") || "";
  const isChatOpen = chatOpen || isChatRequested;
  const carryover = isChatRequested && startsNewSession
    ? location.state?.salesChatCarryover || null
    : null;

  useEffect(() => {
    if (isAdmin || shouldHide) return undefined;
    const alreadyShown = sessionStorage.getItem("whatsapp_popup");
    if (alreadyShown) return undefined;

    const timer = setTimeout(() => {
      setShowPopup(true);
      sessionStorage.setItem("whatsapp_popup", "true");
    }, 10000);
    return () => clearTimeout(timer);
  }, [location.pathname, isAdmin, shouldHide]);

  const startChat = () => {
    setShowPopup(false);
    setChatSession((current) => current + 1);
    setChatOpen(true);
  };

  const closeChat = () => {
    setChatOpen(false);
    if (isChatRequested) {
      params.delete("salesChat");
      params.delete("product");
      params.delete("newSession");
      params.delete("agent");
      const search = params.toString();
      navigate(`${location.pathname}${search ? `?${search}` : ""}`, { replace: true, state: null });
    }
  };

  return (
    <>
      {showPopup && !isAdmin && !shouldHide && (
        <div className="fixed bottom-20 right-5 z-50 w-72 rounded-xl border bg-white p-4 shadow-xl">
          <button onClick={() => setShowPopup(false)} aria-label="Dismiss chat prompt" className="absolute right-2 top-2 text-gray-400 hover:text-black">×</button>
          <p className="mb-3 pr-4 text-sm text-gray-700">Looking for a product or ready to place an order?</p>
          <button onClick={startChat} className="block w-full rounded bg-emerald-600 py-2 text-center text-white hover:bg-emerald-700">Chat with our sales assistant</button>
        </div>
      )}

      {!isAdmin && !shouldHide && (
        <button onClick={startChat} className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-white shadow-lg hover:bg-emerald-700">
          <span aria-hidden="true">💬</span><span className="hidden md:inline">Chat with us</span>
        </button>
      )}

      <GuidedSalesChat
        key={`${location.search}-${chatSession}`}
        open={isChatOpen}
        initialProduct={initialProduct}
        initialAgent={initialAgent}
        carryover={carryover}
        newSession={startsNewSession}
        onClose={closeChat}
      />
    </>
  );
};

export default WhatsAppButton;
