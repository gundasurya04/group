import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  Share2,
  ShoppingBasket,
  Sparkles,
  Store as StoreIcon,
  Truck,
  Users,
} from "lucide-react";
import { groupApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { GroupProgressBar } from "../components/GroupProgressBar";
import { GroupChatPanel } from "../components/GroupChatPanel";
import { StatusBadge } from "../components/StatusBadge";
import type { GroupOrder } from "../types";
import { formatCurrency, formatDateTime, formatTimeRemaining } from "../utils/format";

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const groupId = Number(id);
  const { user } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();

  const [group, setGroup] = useState<GroupOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2500);
    }
  };

  const loadGroup = useCallback(async () => {
    if (!groupId) return;
    try {
      const data = await groupApi.getById(groupId);
      setGroup(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void loadGroup();
    const timer = window.setInterval(() => {
      void loadGroup();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadGroup]);

  const handleJoin = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await groupApi.join(groupId);
      setGroup(updated);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await groupApi.leave(groupId);
      setGroup(updated);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-slate-500">Loading group details...</div>;
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <div className="gc-card p-8">
          <p className="text-sm text-[#74302A] font-medium">{error || "Group not found."}</p>
          <Link to="/groups" className="gc-btn-outline mt-4 text-xs">
            Back to Groups
          </Link>
        </div>
      </div>
    );
  }

  const cartMatchesStore = cart && cart.storeId === group.storeId && cart.items.length > 0;
  const canJoin =
    !group.joinedByCurrentUser &&
    (group.status === "OPEN" || group.status === "PENDING_CONFIRMATION") &&
    group.memberCount < group.maxMembers;
  const canCheckout =
    group.joinedByCurrentUser &&
    !group.checkedOutByCurrentUser &&
    group.thresholdMet &&
    cartMatchesStore &&
    (group.status === "OPEN" || group.status === "PENDING_CONFIRMATION" || group.status === "CONFIRMED");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/groups" className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--gc-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" />
          All Group Orders
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            data-testid="copy-invite-link-btn"
            className="gc-btn-outline text-xs py-1.5 px-3"
          >
            {copiedInvite ? <Check className="h-3.5 w-3.5 text-[var(--gc-primary)]" /> : <Share2 className="h-3.5 w-3.5 text-[var(--gc-primary)]" />}
            {copiedInvite ? "Invite Link Copied" : "Invite Neighbours"}
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <RefreshCw className="h-3.5 w-3.5 text-[var(--gc-primary)]" />
            Real-time Socket.IO sync
          </span>
        </div>
      </div>

      {error && <div className="gc-alert-error">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <div className="gc-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--gc-primary)]">
                    {group.groupCode}
                  </span>
                  <span className="rounded-full bg-[var(--gc-ivory)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--gc-primary)]">
                    Allocation: {group.allocationMethod.replace(/_/g, " ")}
                  </span>
                </div>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[var(--gc-ink)]">{group.title}</h1>
              </div>
              <StatusBadge status={group.status} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 rounded-xl bg-[var(--gc-bg)] p-3">
                <StoreIcon className="h-4 w-4 text-[var(--gc-primary)] shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-400">Participating Store</div>
                  <div className="font-bold text-[var(--gc-ink)]">{group.storeName}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[var(--gc-bg)] p-3">
                <MapPin className="h-4 w-4 text-[var(--gc-primary)] shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-400">Community &amp; Zone</div>
                  <div className="font-bold text-[var(--gc-ink)]">
                    {group.communityName} ({group.communityType === "GATED" ? "Gated" : "Non-Gated"})
                  </div>
                  <div className="text-[11px] text-slate-500">{group.zoneName}</div>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-xl bg-[var(--gc-bg)] p-3">
                <Truck className="h-4 w-4 text-[var(--gc-primary)] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-400">Delivery Selection</div>
                  <div className="font-bold text-[var(--gc-ink)]">
                    {group.deliveryMethod === "COMMON_PICKUP"
                      ? `Common Pickup · ${group.pickupPointName}`
                      : "Individual Doorstep Delivery"}
                  </div>
                  {group.pickupPointAddress && (
                    <div className="text-[11px] text-slate-500">{group.pickupPointAddress}</div>
                  )}
                  {group.pickupPointInstructions && (
                    <div className="text-[11px] text-[var(--gc-primary)] mt-0.5">{group.pickupPointInstructions}</div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[var(--gc-bg)] p-3">
                <Clock className="h-4 w-4 text-[var(--gc-primary)] shrink-0" />
                <div>
                  <div className="text-[11px] text-slate-400">Closing Time</div>
                  <div className="font-bold text-[var(--gc-ink)]">
                    {formatTimeRemaining(group.closingTime)} ({formatDateTime(group.closingTime)})
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] p-4 space-y-3">
              <GroupProgressBar
                currentSubtotal={group.currentSubtotal}
                minOrderValue={group.minOrderValue}
                progressPercentage={group.progressPercentage}
                thresholdMet={group.thresholdMet}
                remainingToMinOrder={group.remainingToMinOrder}
              />

              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="rounded-xl bg-[var(--gc-surface)] p-2.5 border border-[var(--gc-border)]">
                  <div className="text-[11px] text-slate-500">Participants</div>
                  <div className="gc-numeral text-base font-semibold text-[var(--gc-ink)] mt-0.5">
                    {group.memberCount} / {group.maxMembers}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--gc-surface)] p-2.5 border border-[var(--gc-border)]">
                  <div className="text-[11px] text-slate-500">Configured Delivery Fee</div>
                  <div className="gc-numeral text-base font-semibold text-[var(--gc-ink)] mt-0.5">
                    {formatCurrency(group.baseDeliveryFee)}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--gc-surface)] p-2.5 border border-[var(--gc-border)]">
                  <div className="text-[11px] text-slate-500">Your Delivery Share</div>
                  <div className="gc-numeral text-base font-semibold text-[var(--gc-primary)] mt-0.5">
                    {formatCurrency(group.estimatedSharePerMember)}
                  </div>
                </div>
              </div>

              {/* Smart Savings Comparison */}
              <div
                data-testid="smart-savings-panel"
                className="rounded-xl bg-[var(--gc-surface)] border border-[var(--gc-border)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--gc-primary)] text-[#F3F0E7]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="font-semibold text-[var(--gc-ink)]">
                      Smart Delivery Savings Summary
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Separate delivery total: {Math.max(group.memberCount, 1)} × {formatCurrency(group.baseDeliveryFee)} ={" "}
                      <span className="line-through">
                        {formatCurrency(Math.max(group.memberCount, 1) * group.baseDeliveryFee)}
                      </span>{" "}
                      vs combined {formatCurrency(group.baseDeliveryFee)}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Est. savings / member</div>
                  <div className="gc-numeral text-base font-semibold text-[var(--gc-primary)]">
                    {formatCurrency(group.estimatedDeliverySavingsPerMember)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Privacy-Protected Participant Roster */}
          <div className="gc-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--gc-ink)]">
                <Users className="h-5 w-5 text-[var(--gc-primary)]" />
                Participating <em className="italic font-medium text-[var(--gc-primary)]">Neighbours</em> ({group.members.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--gc-primary)] font-medium">
                <Lock className="h-3.5 w-3.5" />
                Addresses, phones &amp; personal product lists kept private
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {group.members.map((m) => (
                <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-bold text-[var(--gc-ink)]">
                      {m.displayName}
                      {m.currentUser && (
                        <span className="ml-2 rounded-full bg-[var(--gc-ivory)] px-2 py-0.5 text-[10px] font-bold text-[var(--gc-primary)]">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{m.communityLabel}</div>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="text-xs font-bold text-[var(--gc-ink)]">
                        Order Value: {formatCurrency(m.cartSubtotalSnapshot)}
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--gc-primary)]">
                        Delivery Share: {formatCurrency(m.deliveryFeeShare)}
                      </div>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <GroupChatPanel
            groupId={group.id}
            storeId={group.storeId}
            isJoinedOrAdmin={group.joinedByCurrentUser || user?.role === "ADMIN"}
            canAnnounce={group.creatorId === user?.id || user?.role === "ADMIN"}
            onGroupUpdated={loadGroup}
          />
        </div>

        {/* Right Action Card */}
        <div className="lg:col-span-4">
          <div className="gc-card p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--gc-ink)]">Group Participation</h2>

            {!user ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Login or sign up to join this neighbourhood group and add your groceries.
                </p>
                <Link to="/auth" className="gc-btn-primary w-full">
                  Login / Sign Up
                </Link>
              </div>
            ) : group.checkedOutByCurrentUser ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-[var(--gc-ivory)] border border-[var(--gc-primary)] p-4 text-xs font-medium text-[var(--gc-ink)]">
                  You have confirmed your order in this group! Track consolidated submission and delivery progress in Order Tracking.
                </div>
                <Link to="/orders" className="gc-btn-primary w-full">
                  Track My Order
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : group.joinedByCurrentUser ? (
              <div className="space-y-3">
                {!cartMatchesStore ? (
                  <div className="gc-alert-note space-y-2">
                    <div className="font-semibold">Select products from {group.storeName}</div>
                    <p>
                      Add groceries from <strong>{group.storeName}</strong> to update your contribution
                      and help hit the {formatCurrency(group.minOrderValue)} target.
                    </p>
                    <Link to={`/catalog?storeId=${group.storeId}`} className="gc-btn-primary w-full text-xs">
                      <ShoppingBasket className="h-3.5 w-3.5" />
                      Shop {group.storeName}
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] p-3.5 text-xs text-[var(--gc-ink)] space-y-1">
                    <div className="font-bold">Your Private Cart: {formatCurrency(cart?.subtotal)}</div>
                    <p>
                      {group.thresholdMet
                        ? "Minimum order target reached! Confirm & complete simulated payment to lock your items."
                        : `Remaining ${formatCurrency(group.remainingToMinOrder)} needed before checkout confirmation unlocks.`}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!canCheckout}
                  onClick={() => navigate(`/checkout/${group.id}`)}
                  className="gc-btn-primary w-full py-3"
                >
                  Confirm &amp; Proceed to Payment
                  <ArrowRight className="h-4 w-4" />
                </button>

                <Link to={`/catalog?storeId=${group.storeId}`} className="gc-btn-secondary w-full text-xs">
                  Add / Edit Products in Cart
                </Link>

                {(group.status === "OPEN" || group.status === "PENDING_CONFIRMATION") && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleLeave()}
                    className="gc-btn-outline w-full text-xs text-[#74302A] hover:bg-[#74302A]/10"
                  >
                    Leave Group
                  </button>
                )}
              </div>
            ) : canJoin ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Join this group to add items from <strong>{group.storeName}</strong> and split the{" "}
                  {formatCurrency(group.baseDeliveryFee)} delivery fee across neighbours.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleJoin()}
                  className="gc-btn-primary w-full py-3"
                >
                  {busy ? "Joining..." : "Join Group"}
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                This group is currently <strong>{group.status.replace(/_/g, " ")}</strong> and cannot accept new members.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
