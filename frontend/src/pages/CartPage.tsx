import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Minus, Plus, ShoppingBasket, Sparkles, Store as StoreIcon, Trash2 } from "lucide-react";
import { communityApi, groupApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useLocationContext } from "../context/LocationContext";
import type { DeliveryMethod, GroupOrder, PickupPoint } from "../types";
import { formatCurrency } from "../utils/format";

export function CartPage() {
  const { user } = useAuth();
  const { cart, updateCartItem, removeCartItem, clearCart } = useCart();
  const { selectedCommunityId } = useLocationContext();
  const navigate = useNavigate();

  const [myGroups, setMyGroups] = useState<GroupOrder[]>([]);
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("COMMON_PICKUP");
  const [pickupPointId, setPickupPointId] = useState<number | undefined>(undefined);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const commId = selectedCommunityId ?? user.primaryCommunity?.id;
    void groupApi.myGroups().then((list) => {
      setMyGroups(
        list.filter((g) => g.status === "OPEN" || g.status === "FULL" || g.status === "PENDING_CONFIRMATION")
      );
    });
    void communityApi.pickupPoints(commId).then((pts) => {
      setPickupPoints(pts);
      if (pts.length > 0) setPickupPointId(pts[0].id);
    });
  }, [user, selectedCommunityId]);

  const handleFindNearbyGroup = async () => {
    if (!cart?.storeId) return;
    setError(null);
    setMatching(true);
    try {
      const result = await groupApi.autoMatch({
        storeId: cart.storeId,
        communityId: selectedCommunityId ?? user?.primaryCommunity?.id,
        deliveryMethod,
        pickupPointId: deliveryMethod === "COMMON_PICKUP" ? pickupPointId : undefined,
        createIfNoMatch: true,
      });
      if (result.groupOrder) {
        navigate(`/groups/${result.groupOrder.id}`);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setMatching(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="gc-card p-8">
          <h1 className="text-xl font-bold text-[var(--gc-ink)]">Sign in to manage your GroupCart</h1>
          <Link to="/auth" className="gc-btn-primary mt-4">
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  const matchingActiveGroup = myGroups.find(
    (g) => cart?.storeId && g.storeId === cart.storeId && !g.checkedOutByCurrentUser
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--gc-ink)]">
            Your Shopping <em className="italic font-medium text-[var(--gc-primary)]">Cart</em>
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Items remain private to you while your subtotal contributes toward your group’s target.
          </p>
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={() => void clearCart()}
            className="gc-btn-outline text-xs text-[#74302A] hover:bg-[#74302A]/10"
          >
            Clear Cart
          </button>
        )}
      </div>

      {error && <div className="gc-alert-error">{error}</div>}

      {!cart || cart.items.length === 0 ? (
        <div className="gc-card p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--gc-ivory)] text-[var(--gc-primary)]">
            <ShoppingBasket className="h-7 w-7" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[var(--gc-ink)]">
            Your cart is <em className="italic font-medium text-[var(--gc-primary)]">empty</em>
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Add groceries starting from a ₹30 milk packet or ₹40 bread loaf, then find a nearby group.
          </p>
          <Link to="/catalog" className="gc-btn-primary">
            Shop Groceries
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] px-4 py-3 text-sm font-bold text-[var(--gc-primary)]">
              <StoreIcon className="h-4 w-4" />
              Store: {cart.storeName}
              <span className="ml-auto text-xs font-semibold">
                Store Target: {formatCurrency(cart.storeMinimumOrderValue)}
              </span>
            </div>

            {cart.items.map((item) => (
              <div key={item.id} className="gc-card p-4 flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="font-display text-base font-semibold text-[var(--gc-ink)] truncate">{item.productName}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {item.unitLabel} · {formatCurrency(item.currentUnitPrice)} each
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void updateCartItem(item.id, item.quantity - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-[var(--gc-bg)]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => void updateCartItem(item.id, item.quantity + 1)}
                    disabled={item.quantity >= item.stockQuantity}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-[var(--gc-bg)] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="text-right min-w-[72px]">
                  <div className="gc-numeral text-base font-semibold text-[var(--gc-ink)]">{formatCurrency(item.lineTotal)}</div>
                </div>

                <button
                  type="button"
                  onClick={() => void removeCartItem(item.id)}
                  className="text-[#4D4942] hover:text-[#74302A] p-1"
                  title="Remove item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5">
            <div className="gc-card p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[var(--gc-ink)]">
                Option A: <em className="italic font-medium text-[var(--gc-primary)]">Automatic Group Ordering</em>
              </h2>

              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Product Subtotal ({cart.totalItemCount} items)</span>
                <span className="gc-numeral text-xl font-semibold text-[var(--gc-ink)]">{formatCurrency(cart.subtotal)}</span>
              </div>

              {matchingActiveGroup ? (
                <div className="rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--gc-primary)]">
                    Active Joined Group Detected
                  </div>
                  <div className="text-sm font-bold text-[var(--gc-ink)]">
                    {matchingActiveGroup.groupCode} · {matchingActiveGroup.title}
                  </div>
                  <div className="text-xs text-slate-700">
                    Combined: {formatCurrency(matchingActiveGroup.currentSubtotal)} /{" "}
                    {formatCurrency(matchingActiveGroup.minOrderValue)} · Est. delivery share:{" "}
                    <strong>{formatCurrency(matchingActiveGroup.estimatedSharePerMember)}</strong>
                  </div>
                  <Link
                    to={`/groups/${matchingActiveGroup.id}`}
                    className="gc-btn-primary w-full text-xs"
                  >
                    Open Group &amp; Confirm
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-[var(--gc-ink)]">
                    Select delivery preference so we match compatible neighbours:
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod("COMMON_PICKUP")}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                        deliveryMethod === "COMMON_PICKUP"
                          ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] text-[var(--gc-primary)]"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <div>Common Pickup Point</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        Store fee {formatCurrency(cart.storeBaseDeliveryFee)} shared
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMethod("DOORSTEP")}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                        deliveryMethod === "DOORSTEP"
                          ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] text-[var(--gc-primary)]"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <div>Doorstep Delivery</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        Includes +{formatCurrency(cart.storeDoorstepSurcharge)} doorstep pool
                      </div>
                    </button>
                  </div>

                  {deliveryMethod === "COMMON_PICKUP" && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">
                        Common Pickup Location
                      </label>
                      <select
                        value={pickupPointId ?? ""}
                        onChange={(e) => setPickupPointId(Number(e.target.value))}
                        className="gc-input text-xs"
                      >
                        {pickupPoints.map((pp) => (
                          <option key={pp.id} value={pp.id}>
                            {pp.name} ({pp.communityName})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleFindNearbyGroup()}
                    disabled={matching}
                    className="gc-btn-primary w-full py-3"
                  >
                    <Sparkles className="h-4 w-4" />
                    {matching ? "Finding Compatible Group..." : "Find Nearby Group"}
                  </button>

                  <Link to="/groups" className="gc-btn-outline w-full text-xs">
                    Or Browse Existing Groups (Option B)
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
