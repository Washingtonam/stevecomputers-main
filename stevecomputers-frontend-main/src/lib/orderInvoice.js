import { formatNaira } from "./currency.js";

export const getInvoiceFilename = (orderId) => {
  const safeOrderId = String(orderId || "order").replace(/[^a-z0-9_-]/gi, "-");
  return `invoice-${safeOrderId}`;
};

export const buildInvoiceMessage = (order) => {
  const items = (order.items || []).map((item) => {
    const quantity = Number(item.quantity) || 0;
    const name = item.product?.name || item.description || "Product";
    const unitPrice = item.price ?? item.unitPrice;
    const lineTotal = unitPrice !== undefined && Number.isFinite(Number(unitPrice))
      ? formatNaira(Number(unitPrice) * quantity)
      : "included in order total";
    return `- ${name} × ${quantity}: ${lineTotal}`;
  });
  const address = [order.address, order.city, order.state].filter(Boolean).join(", ");

  return [
    "Steve Computer Warehouse — Invoice",
    `Invoice: ${order.orderId || order.invoiceNumber || "—"}`,
    `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-NG") : "—"}`,
    `Customer: ${order.customerName || order.user?.name || "—"}`,
    ...(order.customerPhone || order.phone || order.user?.phone
      ? [`Phone: ${order.customerPhone || order.phone || order.user.phone}`]
      : []),
    ...(order.customerEmail || order.user?.email || order.email
      ? [`Email: ${order.customerEmail || order.user?.email || order.email}`]
      : []),
    "",
    "Items:",
    ...items,
    ...(Number(order.deliveryFee) > 0 ? [`Delivery fee: ${formatNaira(order.deliveryFee)}`] : []),
    ...(order.companyAccount?.bankName || order.companyAccount?.accountName || order.companyAccount?.accountNumber
      ? [
          "",
          "Company bank account:",
          ...(order.companyAccount.bankName ? [`Bank: ${order.companyAccount.bankName}`] : []),
          ...(order.companyAccount.accountName ? [`Account name: ${order.companyAccount.accountName}`] : []),
          ...(order.companyAccount.accountNumber ? [`Account number: ${order.companyAccount.accountNumber}`] : [])
        ]
      : []),
    `Total: ${formatNaira(order.totalAmount)}`,
    `Payment method: ${order.paymentMethod || "—"}`,
    `Order status: ${order.status || "—"}`,
    ...(order.deliveryMethod ? [`Delivery method: ${order.deliveryMethod}`] : []),
    ...(address ? [`Address: ${address}`] : []),
    ...(order.notes ? [`Notes: ${order.notes}`] : [])
  ].join("\n");
};
