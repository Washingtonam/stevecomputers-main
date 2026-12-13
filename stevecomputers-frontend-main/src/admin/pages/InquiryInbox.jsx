import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { apiUrl } from "../../lib/api";
import { formatNaira } from "../../lib/currency";

const labels = {
  message: "Message",
  "price-check": "Price check",
  service: "Service request"
};

const InquiryInbox = () => {
  const [inquiries, setInquiries] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [reply, setReply] = useState("");
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [availability, setAvailability] = useState(null);
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const user = JSON.parse(localStorage.getItem("user"));
  const token = localStorage.getItem("token");
  const isAgent = user?.role === "agent";
  const navigate = useNavigate();

  const fetchInquiries = useCallback(async () => {
    try {
      const response = await fetch(apiUrl("/api/inquiries"), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load enquiries");
      setInquiries(data);
      setSelectedId((current) => current && data.some((item) => item._id === current) ? current : data[0]?._id || "");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    Promise.resolve().then(fetchInquiries);
    const interval = window.setInterval(fetchInquiries, 30000);
    return () => window.clearInterval(interval);
  }, [fetchInquiries]);

  useEffect(() => {
    fetch(apiUrl("/api/products"))
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load product prices");
        return response.json();
      })
      .then((data) => setProducts(Array.isArray(data.products) ? data.products : data))
      .catch((error) => toast.error(error.message));
  }, []);

  useEffect(() => {
    if (!isAgent) return undefined;
    let active = true;
    const loadAvailability = async () => {
      try {
        const response = await fetch(apiUrl("/api/agents/me"), {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load availability");
        if (active) setAvailability(data);
      } catch (error) {
        if (active) toast.error(error.message);
      }
    };
    Promise.resolve().then(loadAvailability);
    return () => { active = false; };
  }, [isAgent, token]);

  const selected = inquiries.find((inquiry) => inquiry._id === selectedId);
  const matchingProducts = products
    .filter((product) => product.name?.toLowerCase().includes(productSearch.trim().toLowerCase()))
    .slice(0, 4);

  const sendReply = async (event) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setSending(true);
    try {
      const response = await fetch(apiUrl(`/api/inquiries/${selected._id}/replies`), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: reply })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send reply");
      setInquiries((current) => current.map((item) => item._id === data._id ? data : item));
      setReply("");
      toast.success("Reply sent");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSending(false);
    }
  };

  const toggleAvailability = async () => {
    if (!availability?.isActive) return;
    setUpdatingAvailability(true);
    try {
      const response = await fetch(apiUrl("/api/agents/me/availability"), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ isOnline: !availability.isOnline })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update availability");
      setAvailability(data);
      toast.success(data.isOnline ? "You are now online" : "You are marked away");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUpdatingAvailability(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-3rem)] max-w-7xl flex-col">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">{isAgent ? "Agent workspace" : "Store team"}</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-950">Enquiry inbox</h1>
          <p className="mt-1 text-sm text-slate-500">{isAgent ? "Enquiries routed to you while you were online." : "Incoming customer questions routed to the team."}</p>
        </div>
        <div className="flex gap-2">
          {isAgent && availability && (
            <button
              onClick={toggleAvailability}
              disabled={updatingAvailability || !availability.isActive}
              className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${availability.isOnline ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200" : "bg-slate-200 text-slate-700 hover:bg-slate-300"}`}
            >
              {updatingAvailability ? "Updating…" : !availability.isActive ? "Profile inactive" : availability.isOnline ? "Mark yourself away" : "Go online"}
            </button>
          )}
          {isAgent && <button onClick={() => { localStorage.removeItem("user"); localStorage.removeItem("token"); navigate("/login"); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Sign out</button>}
          {isAgent && <Link to="/agent/invoices" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Invoices</Link>}
          {isAgent && <a href="/" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Storefront</a>}
          <button onClick={fetchInquiries} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Refresh inbox</button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 md:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-b border-slate-200 md:border-b-0 md:border-r">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-700">{inquiries.length} recent enquiries</p>
            <p className="mt-0.5 text-xs text-slate-400">Refreshes automatically every 30 seconds</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? <p className="p-5 text-sm text-slate-500">Loading inbox…</p> :
              inquiries.length === 0 ? <p className="p-5 text-sm text-slate-500">No enquiries yet. New customer messages appear here.</p> :
                inquiries.map((inquiry) => (
                  <button key={inquiry._id} onClick={() => setSelectedId(inquiry._id)} className={`block w-full border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 ${selectedId === inquiry._id ? "bg-blue-50" : ""}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">{inquiry.customerName}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{new Date(inquiry.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="mt-1 truncate text-sm text-slate-500">{inquiry.message}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{labels[inquiry.type] || "Message"}</span>
                      <span className={`text-[10px] font-semibold ${inquiry.status === "responded" ? "text-emerald-700" : "text-amber-700"}`}>{inquiry.status === "responded" ? "Replied" : "New"}</span>
                    </div>
                  </button>
                ))}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          {!selected ? (
            <div className="grid flex-1 place-items-center p-8 text-center text-sm text-slate-500">Select an enquiry to view the conversation.</div>
          ) : (
            <>
              <header className="border-b border-slate-100 px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selected.customerName}</h2>
                    <p className="mt-1 text-sm text-slate-500">{[selected.customerEmail, selected.customerPhone].filter(Boolean).join(" · ") || "No contact details provided"}</p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{labels[selected.type] || "Message"}</span>
                </div>
                {!isAgent && <p className="mt-3 text-xs text-slate-400">Routed to: {selected.assignedAgents?.map((agent) => agent.name).join(", ") || "No agents were online when received"}</p>}
              </header>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-5">
                <article className="max-w-2xl rounded-2xl rounded-tl-sm bg-white p-4 shadow-sm ring-1 ring-slate-200">
                  <p className="mb-2 text-xs font-semibold text-slate-500">Customer · {new Date(selected.createdAt).toLocaleString()}</p>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{selected.message}</p>
                </article>
                {selected.replies?.map((item, index) => (
                  <article key={`${item.createdAt}-${index}`} className={`${item.senderType === "customer" ? "max-w-2xl rounded-tl-sm bg-white text-slate-800" : "ml-auto max-w-2xl rounded-tr-sm bg-blue-700 text-white"} rounded-2xl p-4 shadow-sm`}>
                    <p className={`mb-2 text-xs font-semibold ${item.senderType === "customer" ? "text-slate-500" : "text-blue-100"}`}>{item.senderName} · {new Date(item.createdAt).toLocaleString()}</p>
                    <p className="whitespace-pre-wrap text-sm leading-6">{item.message}</p>
                  </article>
                ))}
              </div>
              <form onSubmit={sendReply} className="border-t border-slate-200 bg-white p-4">
                <details className="mb-3 rounded-xl border border-slate-200 p-3">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-700">Look up current product prices</summary>
                  <label htmlFor="product-price-search" className="sr-only">Search product catalog</label>
                  <input id="product-price-search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search products…" className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500" />
                  <div className="mt-2 space-y-1">
                    {matchingProducts.map((product) => {
                      const price = product.discountPrice || product.price;
                      return (
                        <button key={product._id} type="button" onClick={() => setReply((current) => `${current}${current ? "\n" : ""}The current listed price for ${product.name} is ${formatNaira(price)}.`)} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-xs hover:bg-slate-50">
                          <span className="truncate font-medium text-slate-700">{product.name}</span>
                          <span className="shrink-0 font-bold text-emerald-700">{formatNaira(price)}</span>
                        </button>
                      );
                    })}
                    {productSearch.trim() && matchingProducts.length === 0 && <p className="px-2 py-2 text-xs text-slate-500">No matching products found in the catalog.</p>}
                  </div>
                </details>
                <label htmlFor="inquiry-reply" className="sr-only">Reply to customer</label>
                <div className="flex items-end gap-3">
                  <textarea id="inquiry-reply" rows={2} maxLength={3000} required value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a reply or share a price…" className="min-h-12 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500" />
                  <button disabled={sending || !reply.trim()} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{sending ? "Sending…" : "Send reply"}</button>
                </div>
                <p className="mt-2 text-xs text-slate-400">Replies are saved to this conversation for the customer support team.</p>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default InquiryInbox;
