import { CheckCircle2, Circle } from "lucide-react";
import type { Order } from "../types";

export function OrderTimeline({ order }: { order: Order }) {
  const isPickup = order.deliveryMethod === "COMMON_PICKUP";
  const steps = [
    { key: "GROUP_CREATED", label: "Group created" },
    { key: "TARGET_REACHED", label: "Group target reached" },
    { key: "CUSTOMER_CONFIRMATION", label: "Customer confirmation" },
    { key: "PAYMENT_COMPLETED", label: "Payment completed" },
    { key: "CONSOLIDATED_SUBMITTED", label: "Consolidated order submitted" },
    { key: "ORDER_ACCEPTED", label: "Order accepted" },
    { key: "PACKING", label: "Packing" },
    { key: "DISPATCHED", label: "Dispatched" },
    {
      key: "LAST_MILE",
      label: isPickup ? "Ready for pickup" : "Out for delivery",
    },
    { key: "COMPLETED", label: "Completed" },
  ];

  if (order.status === "CANCELLED") {
    return (
      <div className="gc-alert-error">
        This order was cancelled{order.payment?.status === "REFUNDED" ? " and payment was refunded (simulated)" : ""}.
      </div>
    );
  }

  const paid = order.payment?.status === "PAID";
  let completedStepCount = 3; // Group created, target reached, customer confirmation
  if (paid) completedStepCount = 4;

  const rankMap: Record<string, number> = {
    PENDING_PAYMENT: 3,
    CONFIRMED: 4,
    SUBMITTED_TO_STORE: 5,
    ACCEPTED: 6,
    PACKING: 7,
    DISPATCHED: 8,
    READY_FOR_PICKUP: 9,
    OUT_FOR_DELIVERY: 9,
    COMPLETED: 10,
  };

  completedStepCount = Math.max(completedStepCount, rankMap[order.status] ?? 3);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
      {steps.map((step, idx) => {
        const done = completedStepCount >= idx + 1;
        return (
          <div
            key={step.key}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-medium ${
              done
                ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] text-[var(--gc-ink)]"
                : "border-slate-200 bg-[var(--gc-bg)] text-slate-400"
            }`}
          >
            {done ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--gc-primary)]" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
            )}
            <span className="truncate">{idx + 1}. {step.label}</span>
          </div>
        );
      })}
    </div>
  );
}
