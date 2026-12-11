import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CreditCard, Download, PackageCheck, ReceiptText, RefreshCw, Truck } from "lucide-react";
import { orderApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { OrderTimeline } from "../components/OrderTimeline";
import { SimulatedBanner } from "../components/SimulatedBanner";
import { StatusBadge } from "../components/StatusBadge";
import { ThermalReceiptOverlay } from "../components/ThermalReceiptOverlay";
import type { Order, PaymentMethod } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

export function OrdersPage() {
  const { user } = useAuth();
  const { refreshNotifications } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingOrderId, setRetryingOrderId] = useState<number | null>(null);
  const [retryMethod, setRetryMethod] = useState<PaymentMethod>("SIMULATED_UPI");
  const [error, setError] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<number | null>(null);
  const shownReceiptTxRefs = useRef<Set<string>>(new Set());

  const triggerAutoReceiptOnce = useCallback((candidate: Order) => {
    if (candidate.status === "CANCELLED" || candidate.payment?.status !== "PAID") {
      return;
    }
    const txRef = candidate.payment.transactionRef;
    if (shownReceiptTxRefs.current.has(txRef)) {
      return;
    }
    shownReceiptTxRefs.current.add(txRef);
    setReceiptOrder(candidate);
  }, []);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    try {
      const list = await orderApi.list();
      setOrders(list);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(() => {
      void loadOrders();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [loadOrders]);

  useEffect(() => {
    const state = location.state as { openReceiptOrder?: Order } | null;
    const candidate = state?.openReceiptOrder;
    if (candidate) {
      navigate(location.pathname, { replace: true, state: null });
      triggerAutoReceiptOnce(candidate);
    }
  }, [location.state, location.pathname, navigate, triggerAutoReceiptOnce]);

  const handleRetryPayment = async (orderId: number) => {
    setRetryingOrderId(orderId);
    setError(null);
    try {
      const payment = await orderApi.retryPayment(orderId, {
        paymentMethod: retryMethod,
        simulateFailure: false,
      });
      await loadOrders();
      await refreshNotifications();
      if (payment.status === "PAID") {
        const confirmedOrder = await orderApi.getById(orderId);
        triggerAutoReceiptOnce(confirmedOrder);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setRetryingOrderId(null);
    }
  };

  const handleDirectDownloadPdf = async (order: Order) => {
    if (order.payment?.status !== "PAID" || order.status === "CANCELLED") return;
    setDownloadingOrderId(order.id);
    setError(null);
    try {
      await orderApi.downloadReceiptPdf(order.id, order.orderNumber);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDownloadingOrderId(null);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="gc-card p-8">
          <h1 className="text-xl font-bold text-[var(--gc-ink)]">Login to track your orders</h1>
          <Link to="/auth" className="gc-btn-primary mt-4">
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--gc-ink)]">
            Order Tracking &amp; <em className="italic font-medium text-[var(--gc-primary)]">Consolidated Status</em>
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track your 10-step group order timeline from pool creation to pickup or doorstep delivery.
          </p>
        </div>
        <button type="button" onClick={() => void loadOrders()} className="gc-btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </button>
      </div>

      <SimulatedBanner
        title="Simulated Payment & Logistics Mode"
        description="Payment receipts, refunds, and delivery milestones shown below are simulated locally."
      />

      {error && <div className="gc-alert-error">{error}</div>}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="gc-card p-12 text-center space-y-4">
          <PackageCheck className="mx-auto h-10 w-10 text-[var(--gc-primary)]" />
          <h2 className="text-lg font-bold text-[var(--gc-ink)]">No orders placed yet</h2>
          <p className="text-sm text-slate-600">Add groceries to your cart and confirm through a group order.</p>
          <Link to="/catalog" className="gc-btn-primary">
            Shop Groceries
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <div key={order.id} className="gc-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-semibold text-[var(--gc-ink)]">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Placed {formatDateTime(order.placedAt)} · Store:{" "}
                    <strong className="font-semibold text-[var(--gc-ink)]">{order.storeName}</strong> · Group:{" "}
                    <Link to={`/groups/${order.groupOrderId}`} className="font-semibold text-[var(--gc-primary)] hover:underline">
                      {order.groupCode} ({order.groupStatus.replace(/_/g, " ")})
                    </Link>
                  </div>
                </div>

                <div className="text-right">
                  <div className="gc-numeral text-xl font-semibold text-[var(--gc-ink)]">{formatCurrency(order.totalAmount)}</div>
                  <div className="text-[11px] text-slate-500">
                    Items {formatCurrency(order.itemsSubtotal)} + Delivery {formatCurrency(order.deliveryFeeShare)}
                    {order.doorstepCharge > 0 ? ` + Doorstep ${formatCurrency(order.doorstepCharge)}` : ""}
                    {order.taxAmount > 0 ? ` + Tax ${formatCurrency(order.taxAmount)}` : ""}
                  </div>
                </div>
              </div>

              <OrderTimeline order={order} />

              <div className="grid gap-4 md:grid-cols-2">
                {/* Payment */}
                <div className="rounded-xl border border-slate-200 bg-[var(--gc-bg)] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[var(--gc-ink)]">
                      <CreditCard className="h-4 w-4 text-[var(--gc-primary)]" />
                      Payment ({order.payment?.method.replace(/_/g, " ")})
                    </span>
                    {order.payment && <StatusBadge status={order.payment.status} />}
                  </div>
                  {order.payment && (
                    <>
                      <div className="text-slate-600">
                        Ref: <span className="font-sans font-semibold tabular-nums">{order.payment.transactionRef}</span>
                      </div>
                      <div className="text-[11px] text-[#11110F] bg-[#C59A42]/18 rounded-lg px-2.5 py-1.5 border border-[#C59A42]/60">
                        {order.payment.simulationNote}
                      </div>
                      {(order.payment.status === "FAILED" || order.payment.status === "PENDING") && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <select
                            value={retryMethod}
                            onChange={(e) => setRetryMethod(e.target.value as PaymentMethod)}
                            className="gc-input w-auto text-xs py-1.5"
                          >
                            <option value="SIMULATED_UPI">Simulated UPI</option>
                            <option value="SIMULATED_CARD">Simulated Card</option>
                            <option value="SIMULATED_WALLET">Simulated Wallet</option>
                          </select>
                          <button
                            type="button"
                            disabled={retryingOrderId === order.id}
                            onClick={() => void handleRetryPayment(order.id)}
                            className="gc-btn-primary text-xs py-1.5"
                          >
                            {retryingOrderId === order.id ? "Retrying..." : "Retry Payment"}
                          </button>
                        </div>
                      )}
                      {order.payment.status === "PAID" && order.status !== "CANCELLED" && (
                        <div className="flex flex-wrap items-center gap-2 pt-1.5">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            data-testid={`view-receipt-btn-${order.id}`}
                            className="gc-btn-secondary text-xs py-1.5 px-3"
                          >
                            <ReceiptText className="h-3.5 w-3.5" />
                            View Receipt
                          </button>
                          <button
                            type="button"
                            disabled={downloadingOrderId === order.id}
                            onClick={() => void handleDirectDownloadPdf(order)}
                            data-testid={`download-order-pdf-btn-${order.id}`}
                            className="gc-btn-outline text-xs py-1.5 px-3"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloadingOrderId === order.id ? "Downloading..." : "Download PDF"}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Delivery */}
                <div className="rounded-xl border border-slate-200 bg-[var(--gc-bg)] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[var(--gc-ink)]">
                      <Truck className="h-4 w-4 text-[var(--gc-primary)]" />
                      Delivery ({order.deliveryMethod === "COMMON_PICKUP" ? "Common Pickup" : "Doorstep"})
                    </span>
                    {order.delivery && <StatusBadge status={order.delivery.status} />}
                  </div>
                  {order.delivery && (
                    <>
                      <div className="text-slate-600">
                        Tracking: <span className="font-sans font-semibold tabular-nums">{order.delivery.trackingCode}</span> ·{" "}
                        {order.delivery.courierName}
                      </div>
                      <div className="text-slate-600">
                        Destination:{" "}
                        <strong>
                          {order.delivery.pickupPointName
                            ? `${order.delivery.pickupPointName} (${order.delivery.pickupPointAddress})`
                            : order.delivery.addressSummary}
                        </strong>
                      </div>
                      <div className="text-[11px] text-slate-500">Window: {order.delivery.estimatedWindow}</div>
                    </>
                  )}
                </div>
              </div>

              {/* Items */}
              <div className="rounded-xl border border-[var(--gc-ivory)] bg-white p-3.5">
                <div className="text-xs font-bold text-[var(--gc-ink)] mb-2">Your Private Order Items ({order.items.length})</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-xs text-slate-700">
                      <span>
                        {item.productName} ({item.unitLabel}) × {item.quantity}
                      </span>
                      <span className="font-bold text-[var(--gc-ink)]">{formatCurrency(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ThermalReceiptOverlay order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    </div>
  );
}
