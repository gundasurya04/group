import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CreditCard, MapPin, ShieldCheck, Truck } from "lucide-react";
import { addressApi, communityApi, groupApi, orderApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { SimulatedBanner } from "../components/SimulatedBanner";
import type { Address, Community, CommunityType, GroupOrder, PaymentMethod } from "../types";
import { formatCurrency } from "../utils/format";

export function CheckoutPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const gid = Number(groupId);
  const { user } = useAuth();
  const { cart, refreshCart, refreshNotifications } = useCart();
  const navigate = useNavigate();

  const [group, setGroup] = useState<GroupOrder | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("SIMULATED_UPI");
  const [simulateFailure, setSimulateFailure] = useState(false);

  // Quick add address form
  const [showAddAddr, setShowAddAddr] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrType, setAddrType] = useState<CommunityType>("GATED");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrUnit, setAddrUnit] = useState("");
  const [addrFlat, setAddrFlat] = useState("");
  const [addrLocality, setAddrLocality] = useState("");
  const [addrPostal, setAddrPostal] = useState("560038");
  const [addrCommId, setAddrCommId] = useState<number>(1);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !gid) return;
    void Promise.all([groupApi.getById(gid), addressApi.list(), communityApi.list()])
      .then(([grp, addrList, commList]) => {
        setGroup(grp);
        setAddresses(addrList);
        setCommunities(commList);
        setAddrCommId(grp.communityId);
        setAddrType(grp.communityType);
        const compatible = addrList.find((a) => a.zoneName === grp.zoneName) || addrList[0];
        if (compatible) setSelectedAddressId(compatible.id);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [user, gid]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await addressApi.create({
        communityId: addrCommId,
        communityType: addrType,
        label: addrLabel,
        streetLine1: addrStreet,
        apartmentOrHouse: addrUnit,
        flatNumber: addrType === "GATED" ? addrFlat : undefined,
        locality: addrType === "NON_GATED" ? addrLocality : undefined,
        postalCode: addrPostal || "560038",
        isDefault: true,
      });
      setAddresses((prev) => [created, ...prev]);
      setSelectedAddressId(created.id);
      setShowAddAddr(false);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handlePlaceOrder = async () => {
    if (!group) return;
    setError(null);
    setSubmitting(true);
    try {
      const placedOrder = await orderApi.checkout({
        groupOrderId: group.id,
        deliveryMethod: group.deliveryMethod,
        pickupPointId: group.pickupPointId ?? undefined,
        addressId: group.deliveryMethod === "DOORSTEP" ? selectedAddressId : undefined,
        paymentMethod,
        simulateFailure,
      });
      await refreshCart();
      await refreshNotifications();
      navigate(
        "/orders",
        placedOrder.payment?.status === "PAID" && placedOrder.status !== "CANCELLED"
          ? { state: { openReceiptOrder: placedOrder } }
          : undefined
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">Loading checkout...</div>;
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="gc-card p-8 text-sm text-[#74302A] font-medium">{error || "Group not found."}</div>
      </div>
    );
  }

  const itemsSubtotal = cart?.subtotal ?? 0;
  const totalMemberShare = group.estimatedSharePerMember;
  const estDoorstepPart =
    group.deliveryMethod === "DOORSTEP" && group.doorstepSurcharge > 0 && group.baseDeliveryFee > 0
      ? Number(((totalMemberShare * group.doorstepSurcharge) / group.baseDeliveryFee).toFixed(2))
      : 0;
  const estSharedBaseDelivery = Number((totalMemberShare - estDoorstepPart).toFixed(2));
  const estTax = group.taxRatePercent > 0 ? Number(((itemsSubtotal * group.taxRatePercent) / 100).toFixed(2)) : 0;
  const estFinalTotal = Number((itemsSubtotal + estSharedBaseDelivery + estDoorstepPart + estTax).toFixed(2));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link
        to={`/groups/${group.id}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--gc-primary)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Group {group.groupCode}
      </Link>

      <div>
        <h1 className="font-display text-3xl font-semibold text-[var(--gc-ink)]">
          Confirm &amp; <em className="italic font-medium text-[var(--gc-primary)]">Pay</em> (Checkout)
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          All product subtotals, delivery shares, doorstep surcharges, and taxes are verified server-side.
        </p>
      </div>

      <SimulatedBanner
        title="Simulated Payment & Delivery Mode"
        description="Payment authorization and delivery tracking operate in sandbox simulation mode. Orders are never marked paid until payment confirmation succeeds."
      />

      {error && <div className="gc-alert-error">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          {/* Delivery Selection */}
          <div className="gc-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-[var(--gc-ink)]">
              <Truck className="h-5 w-5 text-[var(--gc-primary)]" />
              Delivery Selection ({group.deliveryMethod === "COMMON_PICKUP" ? "Common Pickup Point" : "Individual Doorstep Delivery"})
            </div>

            {group.deliveryMethod === "COMMON_PICKUP" ? (
              <div className="rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] p-4 space-y-1.5 text-xs">
                <div className="font-bold text-[var(--gc-primary)] text-sm">{group.pickupPointName}</div>
                <div className="text-slate-700">{group.pickupPointAddress}</div>
                {group.pickupPointInstructions && (
                  <div className="text-[var(--gc-ink)] font-medium">{group.pickupPointInstructions}</div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="gc-alert-note flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#74302A] shrink-0 mt-0.5" />
                  <span>
                    Doorstep delivery preserves individual packages to each home and includes last-mile doorstep fees configured by the store; it is not automatically cheaper than standalone orders.
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--gc-ink)]">
                    Select Delivery Address (Zone: {group.zoneName})
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddAddr(!showAddAddr)}
                    className="text-xs font-bold text-[var(--gc-primary)] hover:underline"
                  >
                    + Add Address
                  </button>
                </div>

                {addresses.length > 0 ? (
                  <div className="space-y-2">
                    {addresses.map((a) => (
                      <label
                        key={a.id}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-xs cursor-pointer transition ${
                          selectedAddressId === a.id
                            ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)]"
                            : "border-slate-200 hover:border-[var(--gc-primary)]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="address"
                          checked={selectedAddressId === a.id}
                          onChange={() => setSelectedAddressId(a.id)}
                          className="mt-0.5 text-[var(--gc-primary)]"
                        />
                        <div>
                          <div className="font-bold text-[var(--gc-ink)]">
                            {a.label} · {a.communityName} ({a.communityType === "GATED" ? "Gated" : "Non-Gated"})
                          </div>
                          <div className="text-slate-600">
                            {a.apartmentOrHouse}
                            {a.flatNumber ? ` · Flat ${a.flatNumber}` : ""}, {a.streetLine1}, {a.postalCode}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#74302A] font-medium">No saved addresses yet. Add one below.</p>
                )}

                {showAddAddr && (
                  <form onSubmit={(e) => void handleSaveAddress(e)} className="rounded-xl border border-[var(--gc-ivory)] bg-[var(--gc-bg)] p-4 space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        placeholder="Label (Home, Villa)"
                        className="gc-input text-xs"
                      />
                      <select
                        value={addrCommId}
                        onChange={(e) => setAddrCommId(Number(e.target.value))}
                        className="gc-input text-xs"
                      >
                        {communities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.zoneName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={addrStreet}
                        onChange={(e) => setAddrStreet(e.target.value)}
                        placeholder="Street"
                        className="gc-input text-xs sm:col-span-2"
                      />
                      <input
                        type="text"
                        required
                        value={addrUnit}
                        onChange={(e) => setAddrUnit(e.target.value)}
                        placeholder={addrType === "GATED" ? "Block / Tower" : "House #"}
                        className="gc-input text-xs"
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={addrType === "GATED" ? addrFlat : addrLocality}
                        onChange={(e) =>
                          addrType === "GATED" ? setAddrFlat(e.target.value) : setAddrLocality(e.target.value)
                        }
                        placeholder={addrType === "GATED" ? "Flat Number" : "Locality"}
                        className="gc-input text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={addrPostal}
                        onChange={(e) => setAddrPostal(e.target.value)}
                        placeholder="PIN Code"
                        className="gc-input text-xs"
                      />
                    </div>
                    <button type="submit" className="gc-btn-primary text-xs">
                      Save Address
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="gc-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-base font-bold text-[var(--gc-ink)]">
                <CreditCard className="h-5 w-5 text-[var(--gc-primary)]" />
                Payment Sandbox
              </div>
              <span className="rounded-full bg-[#C59A42]/20 border border-[#C59A42] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#11110F]">
                Simulated Payment Mode
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { id: "SIMULATED_UPI", label: "Simulated UPI", desc: "UPI Sandbox Instant" },
                { id: "SIMULATED_CARD", label: "Simulated Card", desc: "RuPay / Visa / MC Test" },
                { id: "SIMULATED_WALLET", label: "Simulated Wallet", desc: "GroupCart Wallet" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id as PaymentMethod)}
                  className={`rounded-xl border p-3 text-left transition ${
                    paymentMethod === m.id
                      ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)]"
                      : "border-slate-200 hover:border-[var(--gc-primary)]"
                  }`}
                >
                  <div className="text-xs font-bold text-[var(--gc-ink)]">{m.label}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[var(--gc-bg)] px-3 py-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
              />
              Simulate failed payment (tests PENDING/FAILED state &amp; retry payment flow)
            </label>
          </div>
        </div>

        {/* Price Breakdown Card */}
        <div className="lg:col-span-5">
          <div className="gc-card p-6 space-y-4 sticky top-24">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--gc-ink)]">
                Payment <em className="italic font-medium text-[var(--gc-primary)]">Breakdown</em>
              </h2>
              <span className="rounded-full bg-[var(--gc-ivory)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--gc-primary)]">
                {group.allocationMethod.replace(/_/g, " ")}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-[var(--gc-primary)]" />
              <span>
                {group.groupCode} · {group.storeName}
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {cart?.items.map((item) => (
                <div key={item.id} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-[var(--gc-ink)]">{item.productName}</span>
                    <span className="text-slate-500"> × {item.quantity}</span>
                  </div>
                  <span className="font-bold text-[var(--gc-ink)]">{formatCurrency(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Product subtotal</span>
                <span className="font-semibold text-[var(--gc-ink)]">{formatCurrency(itemsSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shared delivery charge</span>
                <span className="font-semibold text-[var(--gc-primary)]">{formatCurrency(estSharedBaseDelivery)}</span>
              </div>
              {estDoorstepPart > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Additional doorstep delivery charge</span>
                  <span className="font-semibold text-[var(--gc-ink)]">{formatCurrency(estDoorstepPart)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Applicable taxes / fees ({group.taxRatePercent}%)</span>
                <span className="font-semibold text-[var(--gc-ink)]">{formatCurrency(estTax)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 items-baseline text-[var(--gc-ink)]">
                <span className="font-display text-base font-semibold">Final amount payable</span>
                <span className="gc-numeral text-xl font-semibold text-[var(--gc-primary)]">{formatCurrency(estFinalTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || !cart || cart.items.length === 0}
              onClick={() => void handlePlaceOrder()}
              className="gc-btn-primary w-full py-3"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? "Processing Payment..." : `Confirm & Pay ${formatCurrency(estFinalTotal)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
