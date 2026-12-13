import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../lib/api";

const Register = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    postalCode: ""
  });

  const handleChange = (e) => {
    setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    try {
      const res = await fetch(apiUrl("/api/auth/register"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(form)
      });

      const data = await res.json();

      if (res.ok) {
        alert("Your customer account has been created");
        navigate("/login");
      } else {
        alert(data.message || "Unable to create your account");
      }

    } catch (error) {
      console.error(error);
      alert("Registration failed. Please try again.");
    }
  };

  return (
    <div className="min-h-[70vh] bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="bg-slate-950 px-6 py-7 text-white sm:px-9">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Steve Computers</p>
          <h1 className="mt-2 text-3xl font-bold">Create your customer account</h1>
          <p className="mt-2 text-sm text-slate-300">Save your contact and delivery details for a smoother checkout.</p>
        </div>
        <form onSubmit={handleRegister} className="grid gap-5 p-6 sm:grid-cols-2 sm:p-9">
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Full name
            <input required autoComplete="name" name="name" value={form.name} onChange={handleChange} placeholder="Your full name" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700">Email address
            <input required type="email" autoComplete="email" name="email" value={form.email} onChange={handleChange} placeholder="you@example.com" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700">Phone number
            <input type="tel" autoComplete="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="Your phone number" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Delivery address
            <input autoComplete="street-address" name="address" value={form.address} onChange={handleChange} placeholder="Street address (optional)" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700">City
            <input autoComplete="address-level2" name="city" value={form.city} onChange={handleChange} placeholder="City" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700">State
            <input autoComplete="address-level1" name="state" value={form.state} onChange={handleChange} placeholder="State" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700">Postal code <span className="font-normal text-slate-400">(optional)</span>
            <input autoComplete="postal-code" name="postalCode" value={form.postalCode} onChange={handleChange} placeholder="Postal code" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="text-sm font-semibold text-slate-700">Password
            <input required type="password" minLength={8} autoComplete="new-password" name="password" value={form.password} onChange={handleChange} placeholder="At least 8 characters" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          </label>
          <button type="submit" className="rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 sm:col-span-2">Create customer account</button>
        </form>
      </div>
    </div>
  );
};

export default Register;
