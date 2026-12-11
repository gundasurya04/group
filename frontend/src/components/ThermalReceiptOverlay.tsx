import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, Loader2, Printer, ShoppingBasket, X } from "lucide-react";
import QRCode from "qrcode";
import { extractErrorMessage } from "../api/client";
import { orderApi } from "../api/endpoints";
import type { Order, PaymentMethod } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

interface ThermalReceiptOverlayProps {
  order: Order | null;
  onClose: () => void;
}

function formatMethodLabel(method?: PaymentMethod | null): string {
  switch (method) {
    case "SIMULATED_UPI":
      return "UPI (Simulated)";
    case "SIMULATED_CARD":
      return "Card (Simulated)";
    case "SIMULATED_WALLET":
      return "Wallet (Simulated)";
    default:
      return "Simulated Payment";
  }
}

export function ThermalReceiptOverlay({ order, onClose }: ThermalReceiptOverlayProps) {
  const [animationFinished, setAnimationFinished] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);

  const isEligiblePaidOrder =
    order !== null && order.status !== "CANCELLED" && order.payment?.status === "PAID";

  const qrPayload = useMemo(() => {
    if (!order || !order.payment) return "";
    return `GROUPCART|ORDER:${order.orderNumber}|TXN:${order.payment.transactionRef}|PAID:${order.totalAmount.toFixed(2)}`;
  }, [order]);

  useEffect(() => {
    if (!isEligiblePaidOrder || !order) return;

    setDownloadError(null);
    setDownloadedFile(null);

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setAnimationFinished(true);
      return;
    }

    setAnimationFinished(false);
    // Fallback safety timer slightly above CSS 1.45s print duration in case animationend is skipped
    const timer = window.setTimeout(() => {
      setAnimationFinished(true);
    }, 1550);

    return () => window.clearTimeout(timer);
  }, [isEligiblePaidOrder, order?.id, order?.payment?.transactionRef]);

  useEffect(() => {
    let active = true;
    if (!isEligiblePaidOrder || !qrPayload) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 140,
      color: {
        dark: "#202620",
        light: "#FDFCF8",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [isEligiblePaidOrder, qrPayload]);

  useEffect(() => {
    if (!isEligiblePaidOrder || !animationFinished) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEligiblePaidOrder, animationFinished, onClose]);

  if (!isEligiblePaidOrder || !order || !order.payment) {
    return null;
  }

  const paidTimestamp = order.payment.paidAt ?? order.placedAt;
  const totalDeliveryFee = (order.deliveryFeeShare || 0) + (order.doorstepCharge || 0);
  const deliveryLocationText =
    order.deliveryMethod === "COMMON_PICKUP"
      ? order.pickupPointName || "Common Pickup Point"
      : order.addressSummary || "Doorstep Delivery Address";

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const { filename } = await orderApi.downloadReceiptPdf(order.id, order.orderNumber);
      setDownloadedFile(filename);
    } catch (err) {
      setDownloadError(extractErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Payment receipt for ${order.orderNumber}`}
      data-testid="thermal-receipt-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-y-auto bg-slate-950/35 backdrop-blur-[1.5px] px-3 sm:px-6 pt-2 sm:pt-4 pb-10"
      onClick={(e) => {
        if (animationFinished && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Top-center thermal receipt printer head & feed slot */}
      <div className="relative w-full max-w-[390px] sm:max-w-[404px] select-none z-10">
        <div className="rounded-t-2xl rounded-b-lg bg-[#11110F] px-4 pt-2 pb-2 shadow-xl border border-[#11110F]">
          <div className="flex items-center justify-between text-[10px] tracking-widest uppercase text-[#F3F0E7]/85 mb-1.5">
            <span className="font-sans font-semibold flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  animationFinished ? "bg-[#064C3B]" : "bg-[#C59A42] animate-pulse"
                }`}
              />
              GroupCart POS-80
            </span>
            <span className="font-sans font-semibold text-[10px] text-[#E8E4D9]">
              {animationFinished ? "PRINTED" : "PRINTING..."}
            </span>
          </div>
          {/* Recessed paper exit slot */}
          <div className="h-2.5 w-full rounded-full bg-slate-950 shadow-[inset_0_3px_6px_rgba(0,0,0,0.9)] border-b border-white/10" />
        </div>
      </div>

      {/* Extruding thermal-paper receipt sliding down smoothly from printer slot */}
      <div
        data-testid="thermal-receipt-sheet"
        className="-mt-2 w-full max-w-[346px] sm:max-w-[366px] drop-shadow-[0_18px_28px_rgba(17,17,15,0.28)]"
      >
        <div
          key={`${order.id}-${order.payment.transactionRef}`}
          onAnimationEnd={() => setAnimationFinished(true)}
          className="gc-receipt-printing"
        >
          {/* Paper sheet body with rounded top shoulders emerging from slot */}
          <div className="gc-thermal-paper rounded-t-md px-5 sm:px-6 pt-4 pb-2.5 text-[#11110F] border-x border-t border-[#E8E4D9]">
            {/* Store & Brand Header */}
            <div className="flex flex-col items-center text-center">
              <div className="inline-flex items-center gap-2 mb-0.5">
                <span className="h-6 w-6 rounded-lg bg-[#064C3B] text-[#F3F0E7] flex items-center justify-center shadow-sm">
                  <ShoppingBasket className="h-3.5 w-3.5" />
                </span>
                <span className="font-display font-bold text-base tracking-tight text-[#11110F]">
                  GroupCart
                </span>
              </div>
              <p className="gc-serif-italic text-[11px] text-[#064C3B] tracking-wide">
                Shop Together. Save Together.
              </p>
              <p className="mt-1 font-sans text-xs font-semibold uppercase tracking-wide text-[#11110F]">
                {order.storeName}
              </p>
              <p className="font-sans text-[10px] text-slate-500 mt-0.5 leading-snug">
                {deliveryLocationText}
              </p>
            </div>

            <div className="my-2 border-t border-dashed border-slate-300" />

            {/* Order Receipt Header & Verified PAID Stamp */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-[11px] font-semibold tracking-wider uppercase text-[#11110F]">
                Payment Receipt
              </span>
              <span
                data-testid="receipt-paid-badge"
                className="inline-flex items-center gap-1 rounded border border-[#064C3B] bg-[#E8E4D9] px-2 py-0.5 font-sans text-[10px] font-semibold tracking-wider text-[#064C3B]"
              >
                <CheckCircle2 className="h-3 w-3" />
                PAID
              </span>
            </div>

            <div className="my-2 border-t border-dashed border-slate-300" />

            {/* Metadata Block */}
            <dl className="space-y-0.5 font-sans tabular-nums text-[11px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Order ID:</dt>
                <dd className="font-bold text-right break-all">{order.orderNumber}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Date:</dt>
                <dd className="text-right tabular-nums">{formatDateTime(paidTimestamp)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Customer:</dt>
                <dd className="font-semibold text-right truncate">{order.customerName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Group:</dt>
                <dd className="text-right">{order.groupCode}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 shrink-0">Delivery:</dt>
                <dd className="text-right">
                  {order.deliveryMethod === "COMMON_PICKUP" ? "Common Pickup" : "Doorstep"}
                </dd>
              </div>
            </dl>

            <div className="my-2 border-t border-dashed border-slate-300" />

            {/* Items Table Header */}
            <div className="flex justify-between font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-500 pb-1 border-b border-dashed border-slate-300">
              <span>Item &amp; Qty</span>
              <span>Amount</span>
            </div>

            {/* Itemized Purchased Lines */}
            <ul className="divide-y divide-dashed divide-slate-200/80 font-sans tabular-nums text-xs">
              {order.items.map((item) => (
                <li key={item.id} className="py-1.5">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-semibold text-[#11110F] leading-snug">
                      {item.productName}{" "}
                      <span className="text-[11px] font-normal text-slate-500">
                        ({item.unitLabel})
                      </span>
                    </span>
                    <span className="gc-numeral font-semibold tabular-nums shrink-0 text-[#11110F]">
                      {formatCurrency(item.lineTotal)}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    {item.quantity} x {formatCurrency(item.unitPrice)}
                  </div>
                </li>
              ))}
            </ul>

            <div className="my-2 border-t border-dashed border-slate-300" />

            {/* Financial Summary */}
            <div className="space-y-1 font-sans text-[11px] sm:text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(order.itemsSubtotal)}</span>
              </div>
              {order.deliveryFeeShare > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Shared Delivery</span>
                  <span>{formatCurrency(order.deliveryFeeShare)}</span>
                </div>
              )}
              {order.doorstepCharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Doorstep Charge</span>
                  <span>{formatCurrency(order.doorstepCharge)}</span>
                </div>
              )}
              {totalDeliveryFee === 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Charge</span>
                  <span>{formatCurrency(0)}</span>
                </div>
              )}
              {order.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>GST / Tax</span>
                  <span>{formatCurrency(order.taxAmount)}</span>
                </div>
              )}

              <div className="pt-1.5 mt-1 border-t-2 border-[#11110F] flex justify-between items-baseline">
                <span className="font-display font-semibold text-sm text-[#11110F]">TOTAL PAID</span>
                <span className="gc-numeral font-semibold text-lg text-[#064C3B]">
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>
            </div>

            <div className="my-2 border-t border-dashed border-slate-300" />

            {/* Payment Verification Details */}
            <dl className="space-y-0.5 font-sans tabular-nums text-[11px]">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Payment Method:</dt>
                <dd className="font-semibold text-right">{formatMethodLabel(order.payment.method)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Status:</dt>
                <dd className="font-semibold text-[#064C3B] text-right">PAID (Verified)</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Txn Ref:</dt>
                <dd className="text-right break-all">{order.payment.transactionRef}</dd>
              </div>
            </dl>

            <div className="my-2 border-t border-dashed border-slate-300" />

            {/* Order QR Verification & Thank You Note */}
            <div className="flex flex-col items-center text-center pt-0.5 pb-1">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${order.orderNumber}`}
                  className="h-20 w-20 rounded border border-slate-200 bg-[#FDFCF8] p-0.5"
                />
              ) : (
                <div className="h-20 w-20 rounded border border-dashed border-slate-300 flex items-center justify-center font-sans text-[10px] text-slate-400">
                  {order.orderNumber}
                </div>
              )}
              <p className="mt-1 font-sans tabular-nums text-[10px] text-slate-500 tracking-wide">
                {order.orderNumber}
              </p>
              <p className="mt-1.5 gc-serif-italic text-xs font-semibold text-[#064C3B]">
                Thank you for shopping together!
              </p>
              <p className="text-[10px] font-sans text-slate-400">
                {order.payment.simulated ? "Simulated Payment Gateway Receipt" : "Official GroupCart Receipt"}
              </p>
            </div>
          </div>

          {/* Authentic serrated zigzag bottom paper edge */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 14"
            preserveAspectRatio="none"
            className="block w-full h-3.5"
          >
            <polygon
              fill="#FDFCF8"
              points="0,0 360,0 360,2 352.5,12 345,2 337.5,12 330,2 322.5,12 315,2 307.5,12 300,2 292.5,12 285,2 277.5,12 270,2 262.5,12 255,2 247.5,12 240,2 232.5,12 225,2 217.5,12 210,2 202.5,12 195,2 187.5,12 180,2 172.5,12 165,2 157.5,12 150,2 142.5,12 135,2 127.5,12 120,2 112.5,12 105,2 97.5,12 90,2 82.5,12 75,2 67.5,12 60,2 52.5,12 45,2 37.5,12 30,2 22.5,12 15,2 7.5,12 0,2"
            />
            <polyline
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="1"
              points="0,2 7.5,12 15,2 22.5,12 30,2 37.5,12 45,2 52.5,12 60,2 67.5,12 75,2 82.5,12 90,2 97.5,12 105,2 112.5,12 120,2 127.5,12 135,2 142.5,12 150,2 157.5,12 165,2 172.5,12 180,2 187.5,12 195,2 202.5,12 210,2 217.5,12 225,2 232.5,12 240,2 247.5,12 255,2 262.5,12 270,2 277.5,12 285,2 292.5,12 300,2 307.5,12 315,2 322.5,12 330,2 337.5,12 345,2 352.5,12 360,2"
            />
          </svg>
        </div>
      </div>

      {/* Actions appear strictly AFTER the thermal printer animation finishes */}
      {animationFinished && (
        <div
          data-testid="receipt-actions"
          className="mt-3 w-full max-w-[346px] sm:max-w-[366px] space-y-2 gc-receipt-actions-in print:hidden"
        >
          {downloadError && <div className="gc-alert-error text-center">{downloadError}</div>}
          {downloadedFile && (
            <div className="rounded-xl bg-[#E8E4D9] border border-[#064C3B] px-3 py-2 text-xs text-[#064C3B] text-center font-medium">
              Saved {downloadedFile}
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              data-testid="download-receipt-btn"
              className="gc-btn-primary flex-1 py-2.5 shadow-lg uppercase tracking-wide text-[11px] sm:text-xs"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  PDF...
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  Download Receipt
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              data-testid="print-receipt-btn"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E8E4D9] px-4 py-2.5 text-[11px] sm:text-xs font-semibold text-[#11110F] shadow-lg border border-[#C59A42] hover:bg-[#F3F0E7] transition-all uppercase tracking-wide"
            >
              <Printer className="h-3.5 w-3.5 text-[#064C3B]" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              data-testid="close-receipt-btn"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--gc-surface)] px-4 py-2.5 text-[11px] sm:text-xs font-semibold text-[var(--gc-ink)] shadow-lg border border-[var(--gc-border)] hover:opacity-90 transition-all uppercase tracking-wide"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
