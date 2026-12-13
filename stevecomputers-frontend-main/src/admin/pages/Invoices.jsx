import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import OrderInvoice from "../../components/OrderInvoice";
import { apiUrl } from "../../lib/api";
import { formatNaira } from "../../lib/currency";
import useStoreSettings from "../../hooks/useStoreSettings";

const emptyInvoice = () => ({
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  items: [{ description: "", quantity: "1", unitPrice: "" }],
  deliveryFee: "0",
  companyAccount: { bankName: "", accountName: "", accountNumber: "" },
  notes: "",
  status: "draft"
});

const invoiceToPayload = (invoice) => ({
  customerName: invoice.customerName,
  customerEmail: invoice.customerEmail || "",
  customerPhone: invoice.customerPhone || "",
  items: invoice.items.map((item) => ({
    description: item.description,
    quantity: item.quantity,
    unitPrice: item.unitPrice
  })),
  deliveryFee: invoice.deliveryFee || 0,
  companyAccount: invoice.companyAccount || {},
  notes: invoice.notes || "",
  status: invoice.status
});

const Invoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(emptyInvoice);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updating, setUpdating] = useState(false);
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const isAgent = user?.role === "agent";
  const { settings } = useStoreSettings();
  const invoiceRows = useMemo(
    () => [
      ...invoices.map((invoice) => ({ type: "invoice", id: `invoice:${invoice._id}`, data: invoice })),
      ...orders.map((order) => ({ type: "order", id: `order:${order._id}`, data: order }))
    ].sort((a, b) => new Date(b.data.createdAt) - new Date(a.data.createdAt)),
    [invoices, orders]
  );
  const selectedRow = useMemo(
    () => invoiceRows.find((row) => row.id === selectedId) || null,
    [invoiceRows, selectedId]
  );
  const selectedInvoice = selectedRow?.type === "invoice" ? selectedRow.data : null;

  const fetchInvoices = useCallback(async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [invoiceResponse, orderResponse] = await Promise.all([
        fetch(apiUrl("/api/invoices"), { headers }),
        fetch(apiUrl("/api/invoices/orders"), { headers })
      ]);
      const [invoiceData, orderData] = await Promise.all([
        invoiceResponse.json(),
        orderResponse.json()
      ]);
      if (!invoiceResponse.ok) throw new Error(invoiceData.message || "Unable to load invoices");
      if (!orderResponse.ok) throw new Error(orderData.message || "Unable to load order invoices");
      if (!Array.isArray(invoiceData) || !Array.isArray(orderData)) {
        throw new Error("Invoice response was invalid");
      }
      const rows = [
        ...invoiceData.map((invoice) => ({ type: "invoice", id: `invoice:${invoice._id}` })),
        ...orderData.map((order) => ({ type: "order", id: `order:${order._id}` }))
      ];
      setInvoices(invoiceData);
      setOrders(orderData);
      setSelectedId((current) => current && rows.some((row) => row.id === current)
        ? current
        : rows[0]?.id || "");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    Promise.resolve().then(fetchInvoices);
  }, [fetchInvoices]);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const updateAccount = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      companyAccount: { ...current.companyAccount, [name]: value }
    }));
  };

  const updateItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index
        ? { ...item, [field]: value }
        : item)
    }));
  };

  const addItem = () => setForm((current) => ({
    ...current,
    items: [...current.items, { description: "", quantity: "1", unitPrice: "" }]
  }));

  const removeItem = (index) => setForm((current) => ({
    ...current,
    items: current.items.length > 1
      ? current.items.filter((_, itemIndex) => itemIndex !== index)
      : current.items
  }));

  const clearForm = () => {
    setEditingId("");
    setForm(emptyInvoice());
  };

  const editInvoice = (invoice) => {
    setEditingId(invoice._id);
    setSelectedId(`invoice:${invoice._id}`);
    setForm({
      customerName: invoice.customerName || "",
      customerEmail: invoice.customerEmail || "",
      customerPhone: invoice.customerPhone || "",
      items: invoice.items.map((item) => ({
        description: item.description,
        quantity: String(item.quantity),
        unitPrice: String(item.unitPrice)
      })),
      deliveryFee: String(invoice.deliveryFee || 0),
      companyAccount: {
        bankName: invoice.companyAccount?.bankName || "",
        accountName: invoice.companyAccount?.accountName || "",
        accountNumber: invoice.companyAccount?.accountNumber || ""
      },
      notes: invoice.notes || "",
      status: invoice.status || "draft"
    });
  };

  const saveInvoice = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        items: form.items.map((item) => ({
          description: item.description.trim(),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice)
        })),
        deliveryFee: Number(form.deliveryFee || 0)
      };
      const response = await fetch(apiUrl(editingId ? `/api/invoices/${editingId}` : "/api/invoices"), {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save invoice");
      toast.success(editingId ? "Invoice updated" : "Invoice created");
      setSelectedId(`invoice:${data._id}`);
      setEditingId("");
      setForm(emptyInvoice());
      await fetchInvoices();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (invoice, status) => {
    setUpdating(true);
    try {
      const response = await fetch(apiUrl(`/api/invoices/${invoice._id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ ...invoiceToPayload(invoice), status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update invoice");
      setInvoices((current) => current.map((item) => item._id === data._id ? data : item));
      toast.success(`Invoice marked ${status}`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUpdating(false);
    }
  };

  const deleteInvoice = async (invoice) => {
    if (!window.confirm(`Permanently delete invoice ${invoice.invoiceNumber}?`)) return;
    setUpdating(true);
    try {
      const response = await fetch(apiUrl(`/api/invoices/${invoice._id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to delete invoice");
      setInvoices((current) => current.filter((item) => item._id !== invoice._id));
      setSelectedId("");
      if (editingId === invoice._id) clearForm();
      toast.success("Invoice deleted");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUpdating(false);
    }
  };

  const subtotal = form.items.reduce(
    (total, item) => total + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );
  const formTotal = subtotal + (Number(form.deliveryFee) || 0);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Team workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-950">Invoices</h1>
          <p className="mt-1 text-sm text-slate-500">Create, update, and share customer invoices.</p>
        </div>
        {isAgent && <Link to="/agent/inbox" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Back to inbox</Link>}
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(340px,0.8fr)]">
        <section className="space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Saved invoices</h2>
                <p className="text-xs text-slate-500">{invoiceRows.length} invoices</p>
              </div>
              <button type="button" onClick={clearForm} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">Create invoice</button>
            </div>
            {loading ? <p className="py-6 text-sm text-slate-500">Loading invoices…</p> :
              invoiceRows.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No invoices yet. Create one to get started.</p> :
                <div className="max-h-[28rem] space-y-2 overflow-y-auto">
                  {invoiceRows.map(({ type, id, data: invoice }) => (
                    <button
                      type="button"
                      key={id}
                      onClick={() => { setSelectedId(id); setEditingId(""); }}
                      className={`w-full rounded-xl border p-4 text-left transition ${selectedId === id ? "border-blue-400 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{invoice.invoiceNumber || invoice.orderId}</span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs capitalize text-blue-700">{type === "order" ? "Order" : "Invoice"}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">{invoice.status || "—"}</span>
                      </span>
                      <span className="mt-1 flex flex-wrap justify-between gap-2 text-sm text-slate-600">
                        <span>{invoice.customerName || invoice.user?.name || "Customer"}</span>
                        <span className="font-semibold">{formatNaira(invoice.totalAmount)}</span>
                      </span>
                      <span className="mt-1 block text-xs text-slate-400">{new Date(invoice.createdAt).toLocaleDateString()}</span>
                    </button>
                  ))}
                </div>}
          </div>

          {selectedRow?.type === "order" && !editingId && (
            <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <OrderInvoice
                order={selectedRow.data}
                recipientPhone={selectedRow.data.phone || selectedRow.data.user?.phone}
                recipientEmail={selectedRow.data.user?.email || selectedRow.data.email}
                showJpgDownload={settings.enableOrderInvoiceJpg !== false}
              />
            </section>
          )}

          {selectedInvoice && !editingId && (
            <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="invoice-no-print mb-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  Status
                  <select value={selectedInvoice.status} disabled={updating} onChange={(event) => changeStatus(selectedInvoice, event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 capitalize">
                    {["draft", "sent", "paid", "void"].map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => editInvoice(selectedInvoice)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">Edit</button>
                  <button type="button" disabled={updating} onClick={() => deleteInvoice(selectedInvoice)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Delete</button>
                </div>
              </div>
              <OrderInvoice
                order={{
                  ...selectedInvoice,
                  orderId: selectedInvoice.invoiceNumber,
                  items: selectedInvoice.items.map((item) => ({
                    description: item.description,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice
                  }))
                }}
                recipientPhone={selectedInvoice.customerPhone}
                recipientEmail={selectedInvoice.customerEmail}
              />
            </section>
          )}
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-bold text-slate-900">{editingId ? "Edit invoice" : "Create invoice"}</h2>
          <p className="mt-1 text-sm text-slate-500">Add customer details, line items, and the company bank account to show on the invoice.</p>
          <form onSubmit={saveInvoice} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Customer name
                <input required maxLength={160} name="customerName" value={form.customerName} onChange={updateForm} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">Customer email
                <input type="email" name="customerEmail" value={form.customerEmail} onChange={updateForm} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">Customer phone
                <input type="tel" name="customerPhone" value={form.customerPhone} onChange={updateForm} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Invoice items</h3>
                <button type="button" onClick={addItem} className="text-sm font-semibold text-blue-700 hover:text-blue-900">+ Add item</button>
              </div>
              <div className="space-y-3">
                {form.items.map((item, index) => (
                  <div key={index} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_80px_130px_auto]">
                    <label className="text-xs font-medium text-slate-500 sm:col-span-1">Description
                      <input required maxLength={240} value={item.description} onChange={(event) => updateItem(index, "description", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900" />
                    </label>
                    <label className="text-xs font-medium text-slate-500">Qty
                      <input required type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(index, "quantity", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900" />
                    </label>
                    <label className="text-xs font-medium text-slate-500">Unit price (₦)
                      <input required type="number" min="0" step="0.01" value={item.unitPrice} onChange={(event) => updateItem(index, "unitPrice", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900" />
                    </label>
                    {form.items.length > 1 && <button type="button" onClick={() => removeItem(index)} aria-label={`Remove item ${index + 1}`} className="self-end rounded-lg px-2 py-2 text-sm text-rose-700 hover:bg-rose-50">Remove</button>}
                  </div>
                ))}
              </div>
            </div>

            <label className="block text-sm font-medium text-slate-700">Delivery fee (₦)
              <input type="number" min="0" step="0.01" name="deliveryFee" value={form.deliveryFee} onChange={updateForm} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>

            <fieldset className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
              <legend className="px-1 text-sm font-bold text-slate-800">Company bank account</legend>
              <label className="block text-sm font-medium text-slate-700">Bank name
                <input name="bankName" value={form.companyAccount.bankName} onChange={updateAccount} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Account name
                <input name="accountName" value={form.companyAccount.accountName} onChange={updateAccount} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Account number
                <input name="accountNumber" value={form.companyAccount.accountNumber} onChange={updateAccount} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </label>
            </fieldset>

            <label className="block text-sm font-medium text-slate-700">Notes
              <textarea name="notes" maxLength={2000} rows={2} value={form.notes} onChange={updateForm} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>

            <p className="flex justify-between border-t border-slate-200 pt-3 font-bold text-slate-900"><span>Invoice total</span><span>{formatNaira(formTotal)}</span></p>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="flex-1 rounded-lg bg-slate-950 px-4 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{saving ? "Saving…" : editingId ? "Save changes" : "Create invoice"}</button>
              {editingId && <button type="button" onClick={clearForm} className="rounded-lg border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};

export default Invoices;
