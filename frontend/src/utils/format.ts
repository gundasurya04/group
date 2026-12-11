export function formatCurrency(amount: number | null | undefined): string {
  const val = typeof amount === "number" ? amount : 0;
  const isWhole = Math.abs(val - Math.round(val)) < 0.001;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(val);
}

export function formatTimeRemaining(isoString: string): string {
  const target = new Date(isoString).getTime();
  const now = Date.now();
  const diffMs = target - now;
  if (Number.isNaN(target)) return "Scheduled";
  if (diffMs <= 0) return "Closed";
  const mins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h left`;
  }
  if (hrs > 0) return `${hrs}h ${remMins}m left`;
  return `${remMins}m left`;
}

export function formatDateTime(isoString: string | null | undefined): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
