import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { apiUrl } from "../../lib/api";
import OrderInvoice from "../../components/OrderInvoice";
import useStoreSettings from "../../hooks/useStoreSettings";

const OrderDetails = () => {
  const { id } = useParams();
  const token = localStorage.getItem("token");
  const { settings } = useStoreSettings();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);

      const res = await fetch(apiUrl(`/api/orders/${id}`), {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await res.json();

      if (res.ok) {
        setOrder(data);
      } else {
        alert(data.message || "Failed to load order");
      }

    } catch (err) {
      console.error(err);
      alert("Error loading order");
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    Promise.resolve().then(fetchOrder);
  }, [fetchOrder]);

  const updateStatus = async (status) => {
    try {
      const res = await fetch(apiUrl(`/api/orders/${order._id}/status`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      if (!res.ok) {
        throw new Error("Failed to update status");
      }

      fetchOrder();

    } catch (err) {
      console.error(err);
      alert("Status update failed");
    }
  };

  const markAsPaid = async () => {
    try {
      const res = await fetch(apiUrl(`/api/orders/${order._id}/pay`), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!res.ok) {
        throw new Error("Failed to mark as paid");
      }

      fetchOrder();

    } catch (err) {
      console.error(err);
      alert("Payment update failed");
    }
  };

  if (loading) return <p className="p-6">Loading...</p>;
  if (!order) return <p className="p-6">Order not found</p>;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="invoice-no-print mb-6 text-2xl font-bold">Order Details</h1>
      <OrderInvoice
        order={order}
        recipientPhone={order.phone || order.user?.phone}
        recipientEmail={order.user?.email || order.email}
        showJpgDownload={settings.enableOrderInvoiceJpg !== false}
      />

      <section className="invoice-no-print mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-white p-4 shadow">
          <select
            value={order.status}
            onChange={(e) => updateStatus(e.target.value)}
            className="border p-2 rounded"
          >
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
          </select>

          {!order.isPaid && (
            <button
              onClick={markAsPaid}
              className="bg-green-600 text-white px-4 py-2 rounded"
            >
              Mark as Paid
            </button>
          )}

          {(order.phone || order.user?.phone) && (
            <a
              href={`tel:${order.phone || order.user.phone}`}
              className="border px-4 py-2 rounded"
            >
              Call Customer
            </a>
          )}
      </section>
    </div>
  );
};

export default OrderDetails;