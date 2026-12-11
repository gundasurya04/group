import { ArrowRight, Clock, MapPin, Store as StoreIcon, Truck, Users } from "lucide-react";
import { Link } from "react-router-dom";
import type { GroupOrder } from "../types";
import { formatCurrency, formatTimeRemaining } from "../utils/format";
import { GroupProgressBar } from "./GroupProgressBar";
import { StatusBadge } from "./StatusBadge";

export function GroupCard({
  group,
  onJoin,
  joining,
}: {
  group: GroupOrder;
  onJoin?: (groupId: number) => void;
  joining?: boolean;
}) {
  const canJoin =
    !group.joinedByCurrentUser &&
    (group.status === "OPEN" || group.status === "PENDING_CONFIRMATION") &&
    group.memberCount < group.maxMembers;

  return (
    <div className="gc-card min-w-0 flex flex-col justify-between p-5 hover:border-[var(--gc-primary)] hover:shadow-soft">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gc-primary)]">
              {group.groupCode}
            </span>
            <span className="rounded-full bg-[var(--gc-ivory)] px-2 py-0.5 text-[10px] font-semibold text-[var(--gc-primary)]">
              {group.allocationMethod.replace(/_/g, " ")}
            </span>
          </div>
          <div className="shrink-0">
            <StatusBadge status={group.status} />
          </div>
        </div>
        <h3 className="mt-1.5 font-display text-lg font-semibold text-[var(--gc-ink)] leading-snug line-clamp-1">{group.title}</h3>

        <div className="mt-3 space-y-1.5 text-xs text-slate-600 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <StoreIcon className="h-3.5 w-3.5 text-[var(--gc-primary)] shrink-0" />
            <span className="font-semibold text-[var(--gc-ink)] truncate min-w-0">{group.storeName}</span>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="h-3.5 w-3.5 text-[var(--gc-primary)] shrink-0" />
            <span className="truncate min-w-0">
              {group.communityName} ·{" "}
              <span className="text-slate-500">
                {group.communityType === "GATED" ? "Gated" : "Non-Gated"} · {group.zoneName}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <Truck className="h-3.5 w-3.5 text-[var(--gc-primary)] shrink-0" />
            <span className="truncate min-w-0">
              {group.deliveryMethod === "COMMON_PICKUP"
                ? `Common Pickup: ${group.pickupPointName || "Shared Hub"}`
                : "Individual Doorstep Delivery (Consolidated)"}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <GroupProgressBar
            currentSubtotal={group.currentSubtotal}
            minOrderValue={group.minOrderValue}
            progressPercentage={group.progressPercentage}
            thresholdMet={group.thresholdMet}
            remainingToMinOrder={group.remainingToMinOrder}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[var(--gc-bg)] p-2.5 text-center border border-[var(--gc-ivory)]">
          <div>
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <Users className="h-3 w-3 text-[var(--gc-primary)]" />
              Members
            </div>
            <div className="gc-numeral text-sm font-semibold text-[var(--gc-ink)] mt-0.5">
              {group.memberCount}/{group.maxMembers}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Est. Fee Share</div>
            <div className="gc-numeral text-sm font-semibold text-[var(--gc-primary)] mt-0.5">
              {formatCurrency(group.estimatedSharePerMember)}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
              <Clock className="h-3 w-3 text-[var(--gc-primary)]" />
              Closing
            </div>
            <div className="text-xs font-semibold text-[var(--gc-ink)] mt-0.5">
              {formatTimeRemaining(group.closingTime)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-100">
        {group.joinedByCurrentUser ? (
          <Link to={`/groups/${group.id}`} className="gc-btn-primary w-full text-xs">
            {group.checkedOutByCurrentUser ? "Confirmed · View Group" : "You're Joined · Open Group"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : canJoin && onJoin ? (
          <>
            <button
              type="button"
              onClick={() => onJoin(group.id)}
              disabled={joining}
              className="gc-btn-primary flex-1 text-xs"
            >
              Join Group
            </button>
            <Link to={`/groups/${group.id}`} className="gc-btn-outline text-xs px-3">
              Details
            </Link>
          </>
        ) : (
          <Link to={`/groups/${group.id}`} className="gc-btn-outline w-full text-xs">
            View Progress
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
