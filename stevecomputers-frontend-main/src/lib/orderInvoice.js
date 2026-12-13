import { formatNaira } from "./currency.js";

export const getInvoiceFilename = (orderId) => {
  const safeOrderId = String(orderId || "order").replace(/[^a-z0-9_-]/gi, "-");
  return `invoice-${safeOrderId}`;
};

export const buildInvoiceMessage = (order) => {
  const items = (order.items || []).map((item) => {
    const quantity = Number(item.quantity) || 0;
    const name = item.product?.name || "Product";
    const lineTotal = Number.isFinite(Number(item.price))
      ? formatNaira(Number(item.price) * quantity)
      : "included in order total";
    return `- ${name} × ${quantity}: ${lineTotal}`;
  });
  const address = [order.address, order.city, order.state].filter(Boolean).join(", ");

  return [
    "Steve Computer Warehouse — Invoice",
    `Order: ${order.orderId || "—"}`,
    `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-NG") : "—"}`,
    `Customer: ${order.customerName || order.user?.name || "—"}`,
    ...(order.phone || order.user?.phone ? [`Phone: ${order.phone || order.user.phone}`] : []),
    ...(order.user?.email ? [`Email: ${order.user.email}`] : []),
    "",
    "Items:",
    ...items,
    ...(Number(order.deliveryFee) > 0 ? [`Delivery fee: ${formatNaira(order.deliveryFee)}`] : []),
    `Total: ${formatNaira(order.totalAmount)}`,
    `Payment method: ${order.paymentMethod || "—"}`,
    `Order status: ${order.status || "—"}`,
    ...(order.deliveryMethod ? [`Delivery method: ${order.deliveryMethod}`] : []),
    ...(address ? [`Address: ${address}`] : [])
  ].join("\n");
};
