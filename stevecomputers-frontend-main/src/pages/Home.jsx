import { useCallback, useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { apiUrl } from "../lib/api";
import { formatNaira } from "../lib/currency";
import { TEAM_INQUIRY_PREFILL_KEY, toWhatsAppDigits } from "../lib/salesChat";
import toast from "react-hot-toast";
import CustomerConversation from "../components/CustomerConversation";
import { clearInquiryAccess, getInquiryAccess, saveInquiryAccess } from "../lib/inquiryAccess";
import useAgentRoster from "../hooks/useAgentRoster";
import { PageSeo } from "../components/Seo";

const Home = () => {
  const [products, setProducts] = useState([]);
  const agents = useAgentRoster();
  const [loading, setLoading] = useState(true);
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquiryAccess, setInquiryAccess] = useState(getInquiryAccess);
  const [inquiry, setInquiry] = useState(() => {
    const shouldPrefill = new URLSearchParams(window.location.search).get("teamInquiry") === "1";
    const message = shouldPrefill ? sessionStorage.getItem(TEAM_INQUIRY_PREFILL_KEY) || "" : "";
    return { name: "", phone: "", email: "", type: "message", message };
  });
  const [index, setIndex] = useState(0);
  const [pause, setPause] = useState(false);

  const touchStartX = useRef(0);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("teamInquiry") === "1") {
      sessionStorage.removeItem(TEAM_INQUIRY_PREFILL_KEY);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/api/products"));
      const data = await res.json();

      if (res.ok) {
        const all = Array.isArray(data.products) ? data.products : data;
        const randomized = [...all].sort(() => Math.random() - 0.5);
        setProducts(randomized.slice(0, 12));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(fetchProducts);
  }, [fetchProducts]);

  const submitInquiry = async (event) => {
    event.preventDefault();
    setSendingInquiry(true);
    try {
      const response = await fetch(apiUrl("/api/inquiries"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inquiry)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send your message");
      const access = { id: data.inquiryId, token: data.accessToken };
      saveInquiryAccess(access);
      setInquiryAccess(access);
      setInquiry({ name: "", phone: "", email: "", type: "message", message: "" });
      toast.success(data.message);
    } catch (error) {
      toast.error(error.message || "Unable to send your message. Please try again.");
    } finally {
      setSendingInquiry(false);
    }
  };

  // ================= AUTO SLIDE =================
  useEffect(() => {
    if (pause || products.length === 0) return;

    const interval = setInterval(() => {
      setIndex((prev) => prev + 1);
    }, 4000);

    return () => clearInterval(interval);
  }, [pause, products]);

  const loopProducts = [...products, ...products];
  const visibleIndex = products.length ? index % products.length : 0;
  const visibleProducts = loopProducts.slice(visibleIndex, visibleIndex + 5);

  const featured = products.slice(0, 6);

  // ================= ARROWS =================
  const nextSlide = () => setIndex((prev) => prev + 1);
  const prevSlide = () =>
    setIndex((prev) => (prev === 0 ? products.length - 1 : prev - 1));

  // ================= MOBILE SWIPE =================
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    const diff = touchStartX.current - e.changedTouches[0].clientX;

    if (diff > 50) nextSlide();
    if (diff < -50) prevSlide();
  };

  const handleAddToCart = (product) => {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];

    const existing = cart.find((item) => item._id === product._id);

    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({ ...product, quantity: 1 });
    }

    localStorage.setItem("cart", JSON.stringify(cart));
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      <PageSeo
        title="Computer & Laptop Sales, Repairs & Services in Benin City | Steve Computer Warehouse"
        description="Steve Computer Warehouse sells computers and laptops, desktops, printers and toners, and provides computer repairs and technology services in Benin City, Nigeria."
      />

      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute -right-32 -top-40 h-96 w-96 rounded-full bg-blue-600/30 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              {agents.filter((agent) => agent.isOnline).length} team members online · Ready to help
            </div>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-blue-300">Steve Computer Warehouse</p>
            <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
              Computer & Laptop Sales, Repairs & Services in <span className="text-blue-300">Benin City</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 md:text-lg">
              Shop computers and gadgets, get a repair quote, or ask about an audit, installation, or training. Our team is here to help.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/products" className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-blue-50">Browse the shop</Link>
              <a href="#inquiry" className="rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Ask about a price or service</a>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
              <span>● Sales & gadgets</span><span>● Hardware repairs</span><span>● Auditing & installations</span>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur md:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div><p className="text-xs font-semibold uppercase tracking-widest text-blue-300">Talk to the team</p><h2 className="mt-1 text-xl font-bold">Your hot agents</h2></div>
              <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">★ Top picks</span>
            </div>
            <p className="mb-4 text-xs leading-5 text-slate-400">Message starts with a quick sales chat, then you can choose an online agent. Or open WhatsApp to call an agent directly.</p>
            <div className="space-y-3">
              {agents.filter((agent) => agent.isHot).slice(0, 2).map((agent) => {
                const waPhone = toWhatsAppDigits(agent.phone || "");
                return (
                  <article key={agent._id} className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div><h3 className="font-semibold">{agent.name}</h3><p className="mt-0.5 text-xs text-slate-400">{agent.title}</p></div>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${agent.isOnline ? "bg-emerald-400/15 text-emerald-300" : "bg-slate-700 text-slate-300"}`}>
                        {agent.isOnline ? "● Online now" : "Away"}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <Link to="/?salesChat=1&newSession=1" className="rounded-lg bg-emerald-500 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-emerald-400">Message an agent</Link>
                      {waPhone ? (
                        <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/20 px-3 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-white/10">Call on WhatsApp</a>
                      ) : (
                        <span className="rounded-lg border border-white/10 px-3 py-2.5 text-center text-xs font-semibold text-slate-500">Call unavailable</span>
                      )}
                    </div>
                  </article>
                );
              })}
              {agents.filter((agent) => agent.isHot).length === 0 && (
                <p className="rounded-xl bg-white/5 p-4 text-sm text-slate-300">Our hot agents will appear here as soon as the team roster is online.</p>
              )}
            </div>
            <a href="#inquiry" className="mt-4 block text-center text-xs font-medium text-slate-400 hover:text-white">Not sure who to contact? Message the whole online team →</a>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto p-6">

        <section className="mb-12 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Live support</p><h2 className="mt-1 text-xl font-bold text-slate-900">People on the ground, ready to help</h2></div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{agents.filter((agent) => agent.isOnline).length} online</span>
          </div>
          {agents.filter((agent) => agent.isOnline).length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {agents.filter((agent) => agent.isOnline).map((agent) => (
                <span key={agent._id} className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />{agent.name}{agent.isHot ? " ★" : ""}
                </span>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500">The team is away right now. Leave a message and we’ll get back to you.</p>}
        </section>

        <section id="inquiry" className="mb-14 scroll-mt-24 rounded-3xl bg-blue-50 p-5 sm:p-8">
          <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-blue-700">We’ll get back to you</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-950">Need a price or a hand?</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">Send a product price check, repair question, or any message. It goes to every active team member who is online.</p>
              <div className="mt-5 rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-blue-100">
                <p className="font-semibold text-slate-900">How it works</p>
                <p className="mt-1">Your enquiry appears in the team inbox, where an agent can share prices and reply in the conversation.</p>
              </div>
            </div>
            {inquiryAccess ? (
              <CustomerConversation
                access={inquiryAccess}
                onClose={() => {
                  clearInquiryAccess();
                  setInquiryAccess(null);
                }}
              />
            ) : (
              <form onSubmit={submitInquiry} className="grid gap-3 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">Your name
                  <input required maxLength={100} value={inquiry.name} onChange={(event) => setInquiry({ ...inquiry, name: event.target.value })} placeholder="Name" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700">Phone
                  <input value={inquiry.phone} onChange={(event) => setInquiry({ ...inquiry, phone: event.target.value })} placeholder="080…" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Email <span className="font-normal text-slate-400">(optional)</span>
                  <input type="email" value={inquiry.email} onChange={(event) => setInquiry({ ...inquiry, email: event.target.value })} placeholder="you@example.com" className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">What can we help with?
                  <select value={inquiry.type} onChange={(event) => setInquiry({ ...inquiry, type: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500">
                    <option value="message">General message</option><option value="price-check">Check a product price</option><option value="service">Repair or service request</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Message
                  <textarea required maxLength={3000} rows={4} value={inquiry.message} onChange={(event) => setInquiry({ ...inquiry, message: event.target.value })} placeholder="Tell us what you’re looking for…" className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500" />
                </label>
                <button disabled={sendingInquiry} className="rounded-lg bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60 sm:col-span-2">{sendingInquiry ? "Sending your enquiry…" : "Send to the online team"}</button>
              </form>
            )}
          </div>
        </section>

        {/* ================= TRENDING SLIDER ================= */}
        {!loading && visibleProducts.length > 0 && (
          <>
            <h2 className="text-2xl font-bold mb-6">🔥 Trending Now</h2>

            <div
              className="relative"
              onMouseEnter={() => setPause(true)}
              onMouseLeave={() => setPause(false)}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* ARROWS */}
              <button
                onClick={prevSlide}
                className="absolute left-0 top-1/2 -translate-y-1/2 bg-white shadow px-3 py-2 rounded-full z-10"
              >
                ←
              </button>

              <button
                onClick={nextSlide}
                className="absolute right-0 top-1/2 -translate-y-1/2 bg-white shadow px-3 py-2 rounded-full z-10"
              >
                →
              </button>

              <div className="overflow-hidden">
                <div className="flex gap-4 transition-all duration-700 ease-in-out">

                  {visibleProducts.map((product, i) => {
                    const price = product.discountPrice || product.price;

                    return (
                      <div
                        key={i}
                        className="min-w-[160px] md:min-w-[200px] bg-white p-3 rounded-xl shadow-sm hover:shadow-lg transition"
                      >
                        <img
                          src={product.images?.[0]}
                          className="w-full h-28 object-cover rounded mb-2"
                        />

                        <p className="text-xs font-semibold truncate">
                          {product.name}
                        </p>

                        <p className="text-green-600 text-sm font-bold">
                          {formatNaira(price)}
                        </p>
                      </div>
                    );
                  })}

                </div>
              </div>
            </div>
          </>
        )}

        
        {/* ================= SERVICES ================= */}
        <div className="mb-14">
          <h2 className="text-2xl font-bold mb-6">🛠 Our Services</h2>

          <div className="grid md:grid-cols-4 gap-5">
            {[
              { title: "POS Installation", link: "/services/pos" },
              { title: "CCTV Setup", link: "/services/cctv" },
              { title: "Device Repairs", link: "/services/repairs" },
              { title: "Training", link: "/services/training" }
            ].map((s, i) => (
              <Link key={i} to={s.link}>
                <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-lg hover:-translate-y-1 transition text-center cursor-pointer">
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-xs text-gray-500 mt-2">
                    Click to learn more →
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* ================= ABOUT ================= */}
        <div className="mb-16 bg-white rounded-xl p-8 shadow-sm">
          <h2 className="text-2xl font-bold mb-4">🏢 About Us</h2>

          <p className="text-gray-600 mb-4">
            Steve Computer Warehouse is a trusted tech hub in Benin City,
            providing reliable gadgets, repairs, and installation services.
          </p>

          <p className="text-gray-600 mb-6">
            With multiple branches and experienced technicians, we deliver
            quality service you can trust.
          </p>

          <Link to="/about">
            <button className="bg-blue-600 text-white px-5 py-2 rounded">
              Learn More
            </button>
          </Link>
        </div>

      </div>

      {/* ================= FEATURED ================= */}
        {!loading && featured.length > 0 && (
          <>
            <h2 className="text-2xl font-bold mb-6 mt-10">🔥 Featured Products</h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 mb-12">
              {featured.map((product) => {
                const price = product.discountPrice || product.price;

                return (
                  <div
                    key={product._id}
                    className="bg-white rounded-xl p-3 shadow-sm hover:shadow-lg transition"
                  >
                    <img
                      src={product.images?.[0]}
                      className="w-full h-28 object-cover rounded mb-2"
                    />

                    <p className="text-xs font-semibold truncate">
                      {product.name}
                    </p>

                    <p className="text-green-600 text-sm font-bold">
                      {formatNaira(price)}
                    </p>

                    <div className="flex gap-1 mt-2">
                      <button
                        onClick={() => handleAddToCart(product)}
                        className="flex-1 text-xs bg-slate-900 text-white py-1 rounded"
                      >
                        Add
                      </button>

                      <Link to={`/product/${product._id}`} className="flex-1">
                        <button className="w-full text-xs border py-1 rounded">
                          View
                        </button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}


      

    </div>
  );
};

export default Home;