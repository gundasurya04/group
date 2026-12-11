import { CheckCircle2, Sparkles } from "lucide-react";
import { formatCurrency } from "../utils/format";

export function GroupProgressBar({
  currentSubtotal,
  minOrderValue,
  progressPercentage,
  thresholdMet,
  remainingToMinOrder,
}: {
  currentSubtotal: number;
  minOrderValue: number;
  progressPercentage: number;
  thresholdMet: boolean;
  remainingToMinOrder: number;
}) {
  const pct = Math.min(100, Math.max(0, progressPercentage));
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px]">
        <span className="inline-flex items-baseline gap-1 font-medium text-[var(--gc-ink)] whitespace-nowrap">
          <span>Combined:</span>
          <span className="gc-numeral text-base font-semibold text-[var(--gc-ink)]">
            {formatCurrency(currentSubtotal)}
          </span>
          <span>/</span>
          <span className="gc-numeral text-sm font-medium">{formatCurrency(minOrderValue)}</span>
          <span>target</span>
        </span>
        {thresholdMet ? (
          <span className="inline-flex items-center gap-1 gc-serif-italic text-xs font-semibold text-[#064C3B] whitespace-nowrap">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            Minimum order target reached!
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-semibold text-[#74302A] whitespace-nowrap">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            Remaining: <span className="gc-numeral text-xs">{formatCurrency(remainingToMinOrder)}</span>
          </span>
        )}
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--gc-progress-track)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            backgroundColor: "var(--gc-progress-fill)",
          }}
        />
      </div>
    </div>
  );
}
