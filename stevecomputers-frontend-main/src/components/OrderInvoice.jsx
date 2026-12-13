import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { buildWhatsAppUrl } from "../lib/salesChat";
import { formatNaira } from "../lib/currency";
import { buildInvoiceMessage, getInvoiceFilename } from "../lib/orderInvoice";

const OrderInvoice = ({ order, recipientPhone = "", recipientEmail = "", showJpgDownload = true }) => {
  const invoiceRef = useRef(null);
  const [exporting, setExporting] = useState("");
  const invoiceNumber = order.orderId || order.invoiceNumber;
  const fileName = getInvoiceFilename(invoiceNumber);
  const message = buildInvoiceMessage(order);
  const emailSubject = `Invoice ${invoiceNumber || ""} — Steve Computer Warehouse`;
  const emailLink = `mailto:${recipientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(message)}`;
  const whatsAppLink = buildWhatsAppUrl(recipientPhone, message)
    || `https://wa.me/?text=${encodeURIComponent(message)}`;
  const address = [order.address, order.city, order.state].filter(Boolean).join(", ");

  const captureInvoice = async () => {
    if (!invoiceRef.current) throw new Error("Invoice is not ready to export");
    const { default: html2canvas } = await import("html2canvas");
    return html2canvas(invoiceRef.current, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true
    });
  };

  const createPdf = async () => {
    const canvas = await captureInvoice();
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const imageWidth = pageWidth - margin * 2;
    const imageHeight = canvas.height * imageWidth / canvas.width;
    const pageContentHeight = pageHeight - margin * 2;
    const image = canvas.toDataURL("image/png");
    let remainingHeight = imageHeight;
    let position = margin;

    pdf.addImage(image, "PNG", margin, position, imageWidth, imageHeight);
    remainingHeight -= pageContentHeight;

    while (remainingHeight > 0) {
      position = remainingHeight - imageHeight + margin;
      pdf.addPage();
      pdf.addImage(image, "PNG", margin, position, imageWidth, imageHeight);
      remainingHeight -= pageContentHeight;
    }

    return pdf;
  };

  const runExport = async (action, callback) => {
    setExporting(action);
    try {
      await callback();
    } catch (error) {
      if (error.name !== "AbortError") toast.error(error.message || "Unable to export invoice");
    } finally {
      setExporting("");
    }
  };

  const downloadPdf = () => runExport("pdf", async () => {
    const pdf = await createPdf();
    pdf.save(`${fileName}.pdf`);
  });

  const downloadJpg = () => runExport("jpg", async () => {
    const canvas = await captureInvoice();
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("Unable to create the invoice image"));
      }, "image/jpeg", 0.94);
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.jpg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const sharePdf = () => runExport("share", async () => {
    if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
      throw new Error("File sharing is not available in this browser. Download the PDF to attach it manually.");
    }
    const pdf = await createPdf();
    const file = new File([pdf.output("blob")], `${fileName}.pdf`, { type: "application/pdf" });
    if (!navigator.canShare({ files: [file] })) {
      throw new Error("File sharing is not supported here. Download the PDF to attach it manually.");
    }
    await navigator.share({
      files: [file],
      title: emailSubject,
      text: message
    });
  });

  const itemName = (item) => item.product?.name || item.description || "Product";
  const itemPrice = (item) => {
    const price = item.price ?? item.unitPrice;
    return price !== undefined && Number.isFinite(Number(price)) ? Number(price) : null;
  };
  const customerName = order.customerName || order.user?.name || "Customer";
  const customerEmail = order.customerEmail || order.user?.email || order.email || "";
  const customerPhone = order.customerPhone || order.phone || order.user?.phone || "";
  const account = order.companyAccount || {};

  return (
    <>
      <section ref={invoiceRef} className="invoice-print-area mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-5 border-b border-slate-200 pb-5">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">Steve Computer Warehouse</p>
            <h1 className="mt-2 text-3xl font-bold">Invoice</h1>
            <p className="mt-1 text-sm text-slate-500">{order.invoiceNumber ? "Invoice" : "Order"} {invoiceNumber || "—"}</p>
          </div>
          <div className="text-sm sm:text-right">
            <p><span className="font-semibold">Date:</span> {order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-NG") : "—"}</p>
            <p className="mt-1 capitalize"><span className="font-semibold">Order status:</span> {order.status || "—"}</p>
            <p className="mt-1 capitalize"><span className="font-semibold">Payment method:</span> {order.paymentMethod || "—"}</p>
          </div>
        </header>

        <section className="grid gap-5 border-b border-slate-200 py-5 sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Bill to</h2>
            <p className="mt-2 font-semibold">{customerName}</p>
            {customerPhone && <p className="mt-1 text-sm text-slate-600">{customerPhone}</p>}
            {customerEmail && <p className="mt-1 break-all text-sm text-slate-600">{customerEmail}</p>}
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Delivery</h2>
            <p className="mt-2 capitalize">{order.deliveryMethod || "—"}</p>
            {address && <p className="mt-1 text-sm text-slate-600">{address}</p>}
          </div>
        </section>

        <div className="overflow-x-auto py-5">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-3 pr-3">Item</th>
                <th className="px-3 py-3 text-right">Qty</th>
                <th className="px-3 py-3 text-right">Unit price</th>
                <th className="py-3 pl-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item, index) => {
                const price = itemPrice(item);
                const quantity = Number(item.quantity) || 0;
                return (
                  <tr key={item._id || `${item.product?._id || item.product}-${index}`} className="border-b border-slate-100">
                    <td className="py-3 pr-3 font-medium">{itemName(item)}</td>
                    <td className="px-3 py-3 text-right">{quantity}</td>
                    <td className="px-3 py-3 text-right">{price === null ? "—" : formatNaira(price)}</td>
                    <td className="py-3 pl-3 text-right font-medium">{price === null ? "—" : formatNaira(price * quantity)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="ml-auto max-w-xs border-t border-slate-200 pt-4 text-sm">
          {Number(order.deliveryFee) > 0 && (
            <p className="flex justify-between gap-4"><span>Delivery fee</span><span>{formatNaira(order.deliveryFee)}</span></p>
          )}
          <p className="mt-3 flex justify-between gap-4 text-lg font-bold"><span>Total</span><span>{formatNaira(order.totalAmount)}</span></p>
        </div>
        {(account.bankName || account.accountName || account.accountNumber) && (
          <section className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900">Company bank account</h2>
            {account.bankName && <p className="mt-2 text-sm"><span className="font-semibold">Bank:</span> {account.bankName}</p>}
            {account.accountName && <p className="mt-1 text-sm"><span className="font-semibold">Account name:</span> {account.accountName}</p>}
            {account.accountNumber && <p className="mt-1 text-sm"><span className="font-semibold">Account number:</span> {account.accountNumber}</p>}
          </section>
        )}
        {order.notes && <p className="mt-5 whitespace-pre-wrap text-sm text-slate-600">{order.notes}</p>}
        <p className="mt-8 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">Thank you for your order.</p>
      </section>

      <div className="invoice-no-print mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">Print invoice</button>
        <button type="button" disabled={Boolean(exporting)} onClick={downloadPdf} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">
          {exporting === "pdf" ? "Preparing PDF…" : "Download PDF"}
        </button>
        {showJpgDownload && (
          <button type="button" disabled={Boolean(exporting)} onClick={downloadJpg} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">
            {exporting === "jpg" ? "Preparing JPG…" : "Download JPG"}
          </button>
        )}
        <button type="button" disabled={Boolean(exporting)} onClick={sharePdf} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">
          {exporting === "share" ? "Preparing share…" : "Share PDF"}
        </button>
        <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">WhatsApp</a>
        <a href={emailLink} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">Email invoice</a>
      </div>
      <p className="invoice-no-print mt-2 text-xs text-slate-500">WhatsApp and email open with the invoice summary. Use Share PDF where available or download the PDF/JPG to attach the full invoice.</p>
    </>
  );
};

export default OrderInvoice;
