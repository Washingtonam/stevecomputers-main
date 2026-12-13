import { useState } from "react";
import { apiUrl } from "../lib/api";

const Profile = () => {
  const user = JSON.parse(localStorage.getItem("user"));
  const token = localStorage.getItem("token");

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [city, setCity] = useState(user?.city || "");
  const [state, setState] = useState(user?.state || "");
  const [postalCode, setPostalCode] = useState(user?.postalCode || "");

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [loading, setLoading] = useState(false);

  // ================= UPDATE PROFILE =================
  const handleUpdate = async () => {
    try {
      setLoading(true);

      const res = await fetch(apiUrl("/api/users/profile"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name, phone, address, city, state, postalCode })
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.message);

      localStorage.setItem("user", JSON.stringify(data.user));

      alert("Profile updated");

    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ================= CHANGE PASSWORD =================
  const handlePassword = async () => {
    try {
      setLoading(true);

      const res = await fetch(apiUrl("/api/users/password"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ oldPassword, newPassword })
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.message);

      alert("Password updated");

      setOldPassword("");
      setNewPassword("");

    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return <p className="p-6 text-center">Please login</p>;
  }

  return (
    <div className="min-h-[70vh] bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Customer account</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-950">My profile</h1>
          <p className="mt-2 text-sm text-slate-500">Keep your contact and delivery details up to date.</p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">Personal and delivery details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Full name
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
              <label className="text-sm font-medium text-slate-700">Email address
                <input value={user?.email || ""} readOnly className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500" />
              </label>
              <label className="text-sm font-medium text-slate-700">Phone number
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Street address
                <input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="Street address" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
              <label className="text-sm font-medium text-slate-700">City
                <input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
              <label className="text-sm font-medium text-slate-700">State
                <input value={state} onChange={(e) => setState(e.target.value)} autoComplete="address-level1" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Postal code <span className="font-normal text-slate-400">(optional)</span>
                <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} autoComplete="postal-code" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
            </div>
            <button onClick={handleUpdate} disabled={loading} className="mt-6 rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{loading ? "Saving…" : "Save profile"}</button>
          </section>

          <section className="h-fit rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">Security</h2>
            <p className="mt-1 text-sm text-slate-500">Choose a strong password you have not used elsewhere.</p>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700">Current password
                <input type="password" autoComplete="current-password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
              <label className="block text-sm font-medium text-slate-700">New password
                <input type="password" minLength={8} autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-600" />
              </label>
            </div>
            <button onClick={handlePassword} disabled={loading || !oldPassword || newPassword.length < 8} className="mt-5 rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{loading ? "Updating…" : "Update password"}</button>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Profile;