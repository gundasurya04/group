import { useEffect, useState } from "react";
import { CreditCard, MapPin, Plus, Star, Trash2, User as UserIcon } from "lucide-react";
import { addressApi, authApi, communityApi, orderApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "../components/StatusBadge";
import type { Address, Community, CommunityType, DeliveryMethod, Payment } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

export function AccountPage() {
  const { user, refreshUser } = useAuth();

  const [communities, setCommunities] = useState<Community[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [primaryCommunityId, setPrimaryCommunityId] = useState<number | undefined>(
    user?.primaryCommunity?.id
  );
  const [deliveryPreference, setDeliveryPreference] = useState<DeliveryMethod>(
    user?.deliveryPreference || "COMMON_PICKUP"
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    user?.notificationsEnabled ?? true
  );

  // Add Address Form
  const [label, setLabel] = useState("Home");
  const [communityId, setCommunityId] = useState<number>(user?.primaryCommunity?.id || 1);
  const [commType, setCommType] = useState<CommunityType>("GATED");
  const [streetLine1, setStreetLine1] = useState("");
  const [apartmentOrHouse, setApartmentOrHouse] = useState("");
  const [flatNumber, setFlatNumber] = useState("");
  const [locality, setLocality] = useState("");
  const [landmark, setLandmark] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [commList, addrList, payList] = await Promise.all([
        communityApi.list(),
        addressApi.list(),
        orderApi.myPayments(),
      ]);
      setCommunities(commList);
      setAddresses(addrList);
      setPayments(payList);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
      setPrimaryCommunityId(user.primaryCommunity?.id);
      setDeliveryPreference(user.deliveryPreference);
      setNotificationsEnabled(user.notificationsEnabled);
      if (user.primaryCommunity) {
        setCommunityId(user.primaryCommunity.id);
        setCommType(user.primaryCommunity.communityType);
        setPostalCode(user.primaryCommunity.postalCode);
      }
      void loadData();
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await authApi.updateProfile({
        fullName,
        phone,
        primaryCommunityId,
        deliveryPreference,
        notificationsEnabled,
      });
      await refreshUser();
      setMsg("Profile, community, delivery & notification preferences updated.");
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await addressApi.create({
        communityId,
        communityType: commType,
        label,
        streetLine1,
        apartmentOrHouse,
        flatNumber: commType === "GATED" ? flatNumber : undefined,
        locality: commType === "NON_GATED" ? locality : undefined,
        landmark: landmark || undefined,
        postalCode,
        isDefault: addresses.length === 0,
      });
      setStreetLine1("");
      setApartmentOrHouse("");
      setFlatNumber("");
      setLocality("");
      setLandmark("");
      await loadData();
      setMsg("Address saved to your address book.");
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleSetDefault = async (id: number) => {
    await addressApi.setDefault(id);
    await loadData();
  };

  const handleDelete = async (id: number) => {
    await addressApi.remove(id);
    await loadData();
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[var(--gc-ink)]">
        Profile, Community &amp; <em className="italic font-medium text-[var(--gc-primary)]">Preferences</em>
      </h1>

      {msg && (
        <div className="rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] px-4 py-3 text-xs font-semibold text-[var(--gc-primary)]">
          {msg}
        </div>
      )}
      {err && <div className="gc-alert-error font-semibold">{err}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={(e) => void handleSaveProfile(e)} className="lg:col-span-5 gc-card p-6 space-y-4">
          <div className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--gc-ink)]">
            <UserIcon className="h-5 w-5 text-[var(--gc-primary)]" />
            Personal Information &amp; Preferences
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Email</label>
            <input type="text" disabled value={user.email} className="gc-input bg-slate-50 text-slate-500" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="gc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Mobile Number</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="gc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Neighbourhood Community</label>
            <select
              value={primaryCommunityId ?? ""}
              onChange={(e) => setPrimaryCommunityId(Number(e.target.value))}
              className="gc-input"
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.communityType === "GATED" ? "Gated" : "Non-Gated"} · {c.zoneName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Preferred Delivery Mode</label>
            <select
              value={deliveryPreference}
              onChange={(e) => setDeliveryPreference(e.target.value as DeliveryMethod)}
              className="gc-input"
            >
              <option value="COMMON_PICKUP">Common Pickup Point</option>
              <option value="DOORSTEP">Individual Doorstep Delivery</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[var(--gc-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
            />
            Receive group threshold, order &amp; delivery notifications
          </label>

          <button type="submit" className="gc-btn-primary w-full">
            Save Changes
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          <div className="gc-card p-6 space-y-4">
            <div className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--gc-ink)]">
              <MapPin className="h-5 w-5 text-[var(--gc-primary)]" />
              Saved Addresses ({addresses.length})
            </div>

            <div className="space-y-2.5">
              {addresses.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[var(--gc-ink)]">{a.label}</span>
                      <span className="rounded-full bg-[var(--gc-bg)] px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                        {a.communityType === "GATED" ? "Gated" : "Non-Gated"}
                      </span>
                      {a.isDefault && (
                        <span className="rounded-full bg-[var(--gc-ivory)] px-2 py-0.5 text-[10px] font-bold text-[var(--gc-primary)]">
                          Default
                        </span>
                      )}
                      <span className="text-[var(--gc-primary)] font-medium">{a.communityName}</span>
                    </div>
                    <div className="text-slate-600 mt-1">
                      {a.apartmentOrHouse}
                      {a.flatNumber ? ` · Flat ${a.flatNumber}` : ""}, {a.streetLine1}
                      {a.locality ? ` · ${a.locality}` : ""} · {a.postalCode}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!a.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefault(a.id)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-[var(--gc-primary)]"
                        title="Set as default"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(a.id)}
                      className="rounded-lg border border-[var(--gc-border)] p-1.5 text-[var(--gc-muted)] hover:text-[#74302A]"
                      title="Delete address"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={(e) => void handleAddAddress(e)} className="border-t border-slate-100 pt-4 space-y-3">
              <div className="text-xs font-bold text-[var(--gc-ink)]">Add New Address</div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Label (Home, Villa)"
                  className="gc-input text-xs"
                />
                <select
                  value={commType}
                  onChange={(e) => setCommType(e.target.value as CommunityType)}
                  className="gc-input text-xs"
                >
                  <option value="GATED">Gated Community</option>
                  <option value="NON_GATED">Non-Gated Street</option>
                </select>
                <select
                  value={communityId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setCommunityId(id);
                    const c = communities.find((item) => item.id === id);
                    if (c) setPostalCode(c.postalCode);
                  }}
                  className="gc-input text-xs"
                >
                  {communities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={streetLine1}
                  onChange={(e) => setStreetLine1(e.target.value)}
                  placeholder="Street line 1"
                  className="gc-input text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  value={apartmentOrHouse}
                  onChange={(e) => setApartmentOrHouse(e.target.value)}
                  placeholder={commType === "GATED" ? "Block / Tower" : "House #"}
                  className="gc-input text-xs"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  value={commType === "GATED" ? flatNumber : locality}
                  onChange={(e) =>
                    commType === "GATED" ? setFlatNumber(e.target.value) : setLocality(e.target.value)
                  }
                  placeholder={commType === "GATED" ? "Flat Number" : "Locality"}
                  className="gc-input text-xs"
                />
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Landmark"
                  className="gc-input text-xs"
                />
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="PIN Code"
                  className="gc-input text-xs"
                />
              </div>
              <button type="submit" className="gc-btn-secondary text-xs">
                <Plus className="h-3.5 w-3.5" />
                Save Address
              </button>
            </form>
          </div>

          {/* Payment History */}
          <div className="gc-card p-6 space-y-3">
            <div className="flex items-center gap-2 font-display text-lg font-semibold text-[var(--gc-ink)]">
              <CreditCard className="h-5 w-5 text-[var(--gc-primary)]" />
              Payment History ({payments.length})
            </div>
            {payments.length === 0 ? (
              <p className="text-xs text-slate-500">No simulated payment transactions yet.</p>
            ) : (
              <div className="space-y-2">
                {payments.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-100 bg-[var(--gc-bg)] p-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-sans font-semibold tabular-nums text-[var(--gc-ink)]">{p.transactionRef}</div>
                      <div className="text-slate-500">
                        {p.method.replace(/_/g, " ")} · {formatDateTime(p.createdAt)}
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="gc-numeral text-base font-semibold text-[var(--gc-ink)]">{formatCurrency(p.amount)}</div>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
