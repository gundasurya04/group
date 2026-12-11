const STYLE_MAP: Record<string, string> = {
  OPEN: "bg-[#C59A42]/20 text-[#11110F] border-[#C59A42]",
  FULL: "bg-[#74302A]/12 text-[#74302A] border-[#74302A]/40",
  PENDING_CONFIRMATION: "bg-[#E8E4D9] text-[#064C3B] border-[#064C3B]/45",
  CONFIRMED: "bg-[#064C3B]/10 text-[#064C3B] border-[#064C3B]/45",
  SUBMITTED: "bg-[#064C3B] text-[#F3F0E7] border-[#064C3B]",
  SUBMITTED_TO_STORE: "bg-[#064C3B]/10 text-[#064C3B] border-[#064C3B]/45",
  ACCEPTED: "bg-[#172D55]/10 text-[#172D55] border-[#172D55]/40",
  DISPATCHED: "bg-[#172D55]/15 text-[#172D55] border-[#172D55]/50",
  OUT_FOR_DELIVERY: "bg-[#172D55] text-[#F3F0E7] border-[#172D55]",
  COMPLETED: "bg-[#064C3B] text-[#F3F0E7] border-[#064C3B]",
  CANCELLED: "bg-[#74302A] text-[#F3F0E7] border-[#74302A]",
  JOINED: "bg-[#E8E4D9] text-[#064C3B] border-[#064C3B]",
  CHECKED_OUT: "bg-[#064C3B] text-[#F3F0E7] border-[#064C3B]",
  PAID: "bg-[#064C3B]/12 text-[#064C3B] border-[#064C3B]",
  FAILED: "bg-[#74302A] text-[#F3F0E7] border-[#74302A]",
  REFUNDED: "bg-[#E8E4D9] text-[#7B634E] border-[#7B634E]/50",
  PENDING: "bg-[#C59A42]/20 text-[#11110F] border-[#C59A42]",
  PENDING_PAYMENT: "bg-[#C59A42]/20 text-[#11110F] border-[#C59A42]",
  PACKING: "bg-[#E8E4D9] text-[#172D55] border-[#172D55]/40",
  READY_FOR_PICKUP: "bg-[#064C3B] text-[#F3F0E7] border-[#064C3B]",
  SCHEDULED: "bg-[#E8E4D9] text-[#7B634E] border-[#7B634E]/45",
  AT_PICKUP_POINT: "bg-[#064C3B]/12 text-[#064C3B] border-[#064C3B]",
  OUT_FOR_DOORSTEP: "bg-[#172D55] text-[#F3F0E7] border-[#172D55]",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STYLE_MAP[status] || "bg-[#E8E4D9] text-[#11110F] border-[#DAD3C3]";
  const label = status.replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}
