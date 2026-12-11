import { Info } from "lucide-react";

export function SimulatedBanner({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="gc-alert-note flex items-start gap-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#74302A]" />
      <div>
        <span className="font-semibold uppercase tracking-wider text-[#11110F]">{title}: </span>
        <span className="text-[#11110F]/85">{description}</span>
      </div>
    </div>
  );
}
