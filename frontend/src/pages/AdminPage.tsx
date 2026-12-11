import { useEffect, useState } from "react";
import { BarChart3, Edit3, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { adminApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "../components/StatusBadge";
import { SimulatedBanner } from "../components/SimulatedBanner";
import type {
  AdminOverview,
  Community,
  DeliveryAllocationMethod,
  GroupOrder,
  GroupOrderStatus,
  Order,
  OrderStatus,
  PaymentAdminItem,
  PickupHubCategory,
  PickupPoint,
  Product,
  Store,
  User,
} from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

type TabKey = "groups" | "orders" | "payments" | "products" | "stores" | "users" | "reports";

export function AdminPage() {
  const { user } = useAuth();

  const [tab, setTab] = useState<TabKey>("groups");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<GroupOrder[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentAdminItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Add / Edit Product state
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [pStoreId, setPStoreId] = useState<number>(1);
  const [pSku, setPSku] = useState("");
  const [pName, setPName] = useState("");
  const [pCat, setPCat] = useState("Milk and dairy");
  const [pDesc, setPDesc] = useState("");
  const [pUnit, setPUnit] = useState("500 ml");
  const [pPrice, setPPrice] = useState("30");
  const [pMrp, setPMrp] = useState("35");
  const [pStock, setPStock] = useState("100");
  const [pBadge, setPBadge] = useState("Fresh");

  // Edit Store state
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [sMinOrder, setSMinOrder] = useState("");
  const [sBaseFee, setSBaseFee] = useState("");
  const [sDoorstep, setSDoorstep] = useState("");
  const [sTax, setSTax] = useState("");
  const [sAlloc, setSAlloc] = useState<DeliveryAllocationMethod>("EQUAL");

  // Pickup hub form
  const [ppCommId, setPpCommId] = useState<number>(1);
  const [ppHubCat, setPpHubCat] = useState<PickupHubCategory>("CLUBHOUSE");
  const [ppName, setPpName] = useState("");
  const [ppLandmark, setPpLandmark] = useState("");
  const [ppAddr, setPpAddr] = useState("");
  const [ppInstr, setPpInstr] = useState("");

  const loadAll = async () => {
    try {
      const [ov, uList, gList, oList, payList, pList, sList, ppList, cList] = await Promise.all([
        adminApi.overview(),
        adminApi.users(),
        adminApi.groups(),
        adminApi.orders(),
        adminApi.payments(),
        adminApi.products(),
        adminApi.stores(),
        adminApi.pickupPoints(),
        adminApi.communities(),
      ]);
      setOverview(ov);
      setUsers(uList);
      setGroups(gList);
      setOrders(oList);
      setPayments(payList);
      setProducts(pList);
      setStores(sList);
      setPickupPoints(ppList);
      setCommunities(cList);
      if (sList.length > 0 && !sList.some((s) => s.id === pStoreId)) setPStoreId(sList[0].id);
      if (cList.length > 0 && !cList.some((c) => c.id === ppCommId)) setPpCommId(cList[0].id);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  useEffect(() => {
    if (user?.role === "ADMIN") {
      void loadAll();
    }
  }, [user]);

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="gc-card p-8 text-sm font-semibold text-[#74302A]">
          Administrator privileges required to access the Admin Dashboard.
        </div>
      </div>
    );
  }

  const handleGroupStatus = async (groupId: number, status: GroupOrderStatus) => {
    setMsg(null);
    setErr(null);
    try {
      await adminApi.updateGroupStatus(groupId, status);
      await loadAll();
      setMsg(`Updated group #${groupId} status to ${status}.`);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleGroupAlloc = async (groupId: number, method: DeliveryAllocationMethod) => {
    setMsg(null);
    setErr(null);
    try {
      await adminApi.updateGroupAllocation(groupId, method, method === "ADMIN_CONFIGURED" ? 10 : null);
      await loadAll();
      setMsg(`Updated delivery cost allocation for group #${groupId} to ${method}.`);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleOrderStatus = async (orderId: number, orderStatus: OrderStatus) => {
    setMsg(null);
    setErr(null);
    try {
      await adminApi.updateOrderStatus(orderId, { orderStatus });
      await loadAll();
      setMsg(`Updated order #${orderId} to ${orderStatus}.`);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const payload = {
        storeId: pStoreId,
        sku: pSku,
        name: pName,
        category: pCat,
        description: pDesc,
        unitLabel: pUnit,
        price: Number(pPrice),
        mrp: Number(pMrp),
        stockQuantity: Number(pStock),
        badge: pBadge || null,
        active: true,
      };
      if (editingProductId) {
        await adminApi.updateProduct(editingProductId, payload);
        setMsg(`Updated "${pName}" to ₹${pPrice}.`);
      } else {
        await adminApi.createProduct(payload);
        setMsg(`Added "${pName}" to store catalogue.`);
      }
      setEditingProductId(null);
      setPSku("");
      setPName("");
      setPDesc("");
      await loadAll();
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setPStoreId(p.storeId);
    setPSku(p.sku);
    setPName(p.name);
    setPCat(p.category);
    setPDesc(p.description);
    setPUnit(p.unitLabel);
    setPPrice(String(p.price));
    setPMrp(String(p.mrp));
    setPStock(String(p.stockQuantity));
    setPBadge(p.badge || "");
  };

  const handleDeleteProduct = async (id: number) => {
    await adminApi.deleteProduct(id);
    await loadAll();
    setMsg(`Deactivated product #${id}.`);
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStore) return;
    setMsg(null);
    setErr(null);
    try {
      await adminApi.updateStore(editingStore.id, {
        code: editingStore.code,
        name: editingStore.name,
        description: editingStore.description,
        communityId: editingStore.communityId,
        addressText: editingStore.addressText,
        minimumOrderValue: Number(sMinOrder),
        baseDeliveryFee: Number(sBaseFee),
        doorstepSurcharge: Number(sDoorstep),
        taxRatePercent: Number(sTax),
        defaultAllocationMethod: sAlloc,
        adminConfiguredDeliveryShare: sAlloc === "ADMIN_CONFIGURED" ? 10 : null,
        maxGroupMembersDefault: editingStore.maxGroupMembersDefault,
        openingHours: editingStore.openingHours,
        active: editingStore.active,
      });
      setEditingStore(null);
      await loadAll();
      setMsg(`Updated store settings for ${editingStore.name}.`);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleRefundPayment = async (paymentId: number) => {
    setMsg(null);
    setErr(null);
    try {
      await adminApi.refundPayment(paymentId, "Admin issued simulated refund");
      await loadAll();
      setMsg(`Simulated refund processed for payment #${paymentId}.`);
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const handleToggleUser = async (u: User) => {
    await adminApi.toggleUserStatus(u.id, !u.enabled);
    await loadAll();
  };

  const handleCreatePickupPoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await adminApi.createPickupPoint({
        communityId: ppCommId,
        hubCategory: ppHubCat,
        name: ppName,
        landmark: ppLandmark,
        addressText: ppAddr,
        instructions: ppInstr,
        maxDailyCapacity: 50,
        active: true,
      });
      setPpName("");
      setPpLandmark("");
      setPpAddr("");
      setPpInstr("");
      await loadAll();
      setMsg("New common pickup point added.");
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--gc-primary)]">
          <ShieldCheck className="h-4 w-4" />
          Protected Administrator Dashboard
        </div>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[var(--gc-ink)]">
          GroupCart Operations &amp; <em className="italic font-medium text-[var(--gc-primary)]">Store Control</em>
        </h1>
      </div>

      <SimulatedBanner
        title="Admin Sandbox Controls"
        description="Store threshold/price updates apply live across customer carts; order status updates and payment refunds trigger simulated fulfillment notifications."
      />

      {msg && (
        <div className="rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] px-4 py-3 text-xs font-semibold text-[var(--gc-primary)]">
          {msg}
        </div>
      )}
      {err && <div className="gc-alert-error font-semibold">{err}</div>}

      {/* 6 Summary KPIs using exact reference card colors */}
      {overview && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="gc-card p-4">
            <div className="text-[11px] text-[var(--gc-muted)]">Registered Users</div>
            <div className="mt-1 gc-numeral text-3xl font-semibold text-[var(--gc-ink)]">{overview.totalUsers}</div>
          </div>
          <div className="gc-card-forest p-4">
            <div className="text-[11px] text-[#F3F0E7]/85 font-semibold">Active Groups</div>
            <div className="mt-1 gc-numeral text-3xl font-semibold text-[#F3F0E7]">{overview.activeGroups}</div>
          </div>
          <div className="gc-card-navy p-4">
            <div className="text-[11px] text-[#F3F0E7]/85 font-semibold">Total Orders</div>
            <div className="mt-1 gc-numeral text-3xl font-semibold text-[#F3F0E7]">{overview.totalOrders}</div>
          </div>
          <div className="gc-card-mustard p-4">
            <div className="text-[11px] text-[#11110F] font-semibold">Pending Orders</div>
            <div className="mt-1 gc-numeral text-3xl font-semibold text-[#11110F]">{overview.pendingOrders}</div>
          </div>
          <div className="gc-card-burgundy p-4">
            <div className="text-[11px] text-[#F3F0E7]/85 font-semibold">Completed Orders</div>
            <div className="mt-1 gc-numeral text-3xl font-semibold text-[#F3F0E7]">{overview.completedOrders}</div>
          </div>
          <div className="gc-card p-4 bg-[var(--gc-ivory)] border-[#064C3B]">
            <div className="text-[11px] font-semibold text-[#064C3B]">Total Group Value</div>
            <div className="mt-1 gc-numeral text-2xl font-semibold text-[var(--gc-ink)]">
              {formatCurrency(overview.totalGroupOrderValue)}
            </div>
          </div>
        </div>
      )}

      {/* 7 Admin Management Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--gc-ivory)] pb-3">
        {[
          { key: "groups", label: `Group Orders (${groups.length})` },
          { key: "orders", label: `Orders (${orders.length})` },
          { key: "payments", label: `Payments & Refunds (${payments.length})` },
          { key: "products", label: `Products (${products.length})` },
          { key: "stores", label: `Stores & Pickup (${stores.length})` },
          { key: "users", label: `Users (${users.length})` },
          { key: "reports", label: "Reports" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as TabKey)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === t.key
                ? "bg-[var(--gc-primary)] text-white"
                : "bg-white text-[var(--gc-ink)] border border-slate-200 hover:bg-[var(--gc-ivory)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Group Order Management */}
      {tab === "groups" && (
        <div className="space-y-3">
          {groups.map((g) => (
            <div key={g.id} className="gc-card p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[var(--gc-ink)]">{g.groupCode}</span>
                  <StatusBadge status={g.status} />
                  <span className="rounded-full bg-[var(--gc-ivory)] px-2 py-0.5 text-[10px] font-bold text-[var(--gc-primary)]">
                    {g.allocationMethod}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {g.title} · {g.storeName} · {g.communityName} ({g.deliveryMethod})
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Combined {formatCurrency(g.currentSubtotal)} / {formatCurrency(g.minOrderValue)} ·{" "}
                  {g.memberCount}/{g.maxMembers} members
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={g.allocationMethod}
                  onChange={(e) => void handleGroupAlloc(g.id, e.target.value as DeliveryAllocationMethod)}
                  className="gc-input w-auto text-[11px] py-1"
                >
                  <option value="EQUAL">Equal</option>
                  <option value="PROPORTIONAL">Proportional</option>
                  <option value="ADMIN_CONFIGURED">Admin-Configured (₹10)</option>
                </select>

                {(["CONFIRMED", "SUBMITTED", "COMPLETED", "CANCELLED"] as GroupOrderStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={g.status === st}
                    onClick={() => void handleGroupStatus(g.id, st)}
                    className="gc-btn-outline px-2.5 py-1.5 text-[11px]"
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order & Delivery Tracking Updates */}
      {tab === "orders" && (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="gc-card p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[var(--gc-ink)]">{o.orderNumber}</span>
                  <StatusBadge status={o.status} />
                  {o.payment && <StatusBadge status={o.payment.status} />}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Customer: <strong>{o.customerName}</strong> · Group {o.groupCode} · Total{" "}
                  <strong>{formatCurrency(o.totalAmount)}</strong>
                </div>
                {o.delivery && (
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Delivery: {o.delivery.trackingCode} ({o.delivery.status})
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    "SUBMITTED_TO_STORE",
                    "ACCEPTED",
                    "PACKING",
                    "DISPATCHED",
                    "READY_FOR_PICKUP",
                    "OUT_FOR_DELIVERY",
                    "COMPLETED",
                  ] as OrderStatus[]
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={o.status === st}
                    onClick={() => void handleOrderStatus(o.id, st)}
                    className="gc-btn-outline px-2 py-1 text-[10px]"
                  >
                    {st.replace(/_/g, " ")}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Payments & Refunds */}
      {tab === "payments" && (
        <div className="space-y-3">
          {payments.map((p) => (
            <div key={p.paymentId} className="gc-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-sans font-semibold tabular-nums text-[var(--gc-ink)]">{p.transactionRef}</span>
                  <StatusBadge status={p.status} />
                </div>
                <div className="text-slate-600 mt-1">
                  Order {p.orderNumber} · Customer: <strong>{p.customerName}</strong> · Group {p.groupCode}
                </div>
                <div className="text-slate-400">
                  {p.method.replace(/_/g, " ")} · {formatDateTime(p.createdAt)}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="gc-numeral text-base font-semibold text-[var(--gc-ink)]">{formatCurrency(p.amount)}</span>
                {p.status === "PAID" && (
                  <button
                    type="button"
                    onClick={() => void handleRefundPayment(p.paymentId)}
                    className="gc-btn-outline text-xs text-[#74302A] hover:bg-[#74302A]/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Issue Refund
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product Management */}
      {tab === "products" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={(e) => void handleSaveProduct(e)} className="lg:col-span-4 gc-card p-5 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-[var(--gc-ink)]">
                {editingProductId ? `Edit Product #${editingProductId}` : "Add Grocery Product"}
              </div>
              {editingProductId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProductId(null);
                    setPSku("");
                    setPName("");
                    setPDesc("");
                  }}
                  className="text-xs text-slate-500 hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <select value={pStoreId} onChange={(e) => setPStoreId(Number(e.target.value))} className="gc-input text-xs">
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={pSku}
                onChange={(e) => setPSku(e.target.value)}
                placeholder="SKU"
                className="gc-input text-xs"
              />
              <select value={pCat} onChange={(e) => setPCat(e.target.value)} className="gc-input text-xs">
                {[
                  "Milk and dairy",
                  "Fruits",
                  "Vegetables",
                  "Bread and bakery",
                  "Eggs",
                  "Snacks",
                  "Beverages",
                  "Household products",
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Product Name"
              className="gc-input text-xs"
            />
            <input
              type="text"
              required
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              placeholder="Description"
              className="gc-input text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                placeholder="Unit (500 ml)"
                className="gc-input text-xs"
              />
              <input
                type="text"
                value={pBadge}
                onChange={(e) => setPBadge(e.target.value)}
                placeholder="Badge"
                className="gc-input text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                step="0.01"
                required
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
                placeholder="Price ₹"
                className="gc-input text-xs"
              />
              <input
                type="number"
                step="0.01"
                required
                value={pMrp}
                onChange={(e) => setPMrp(e.target.value)}
                placeholder="MRP ₹"
                className="gc-input text-xs"
              />
              <input
                type="number"
                required
                value={pStock}
                onChange={(e) => setPStock(e.target.value)}
                placeholder="Stock"
                className="gc-input text-xs"
              />
            </div>
            <button type="submit" className="gc-btn-primary w-full text-xs">
              <Plus className="h-3.5 w-3.5" />
              {editingProductId ? "Update Product & Price" : "Create Product"}
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2.5">
            {products.map((p) => (
              <div key={p.id} className="gc-card p-3.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-[var(--gc-ink)]">
                    {p.name} <span className="font-normal text-slate-500">({p.unitLabel})</span>
                    {!p.active && (
                      <span className="ml-2 rounded-full bg-[#74302A]/10 px-2 py-0.5 text-[10px] text-[#74302A]">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="text-slate-500">
                    {p.sku} · {p.storeName} · {p.category}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="gc-numeral text-base font-semibold text-[var(--gc-primary)]">{formatCurrency(p.price)}</div>
                    <div className="text-slate-500">Stock: {p.stockQuantity}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditProduct(p)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-[var(--gc-primary)]"
                    title="Edit product"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteProduct(p.id)}
                    className="rounded-lg border border-[var(--gc-border)] p-1.5 text-[var(--gc-muted)] hover:text-[#74302A]"
                    title="Deactivate product"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stores & Delivery Pickup Points */}
      {tab === "stores" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={(e) => void handleCreatePickupPoint(e)} className="lg:col-span-4 gc-card p-5 space-y-3 h-fit">
            <div className="text-sm font-bold text-[var(--gc-ink)]">Add Common Pickup Hub</div>
            <select
              value={ppCommId}
              onChange={(e) => setPpCommId(Number(e.target.value))}
              className="gc-input text-xs"
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={ppHubCat}
              onChange={(e) => setPpHubCat(e.target.value as PickupHubCategory)}
              className="gc-input text-xs"
            >
              <option value="CLUBHOUSE">Community Clubhouse</option>
              <option value="SECURITY_RECEPTION">Security Reception</option>
              <option value="DESIGNATED_COLLECTION_AREA">Designated Collection Area</option>
              <option value="LOCAL_PICKUP_LOCATION">Local Pickup Location</option>
              <option value="PARTICIPATING_STORE">Participating Local Store</option>
              <option value="APPROVED_COLLECTION_POINT">Approved Collection Point</option>
            </select>
            <input
              type="text"
              required
              value={ppName}
              onChange={(e) => setPpName(e.target.value)}
              placeholder="Hub Name"
              className="gc-input text-xs"
            />
            <input
              type="text"
              required
              value={ppLandmark}
              onChange={(e) => setPpLandmark(e.target.value)}
              placeholder="Landmark"
              className="gc-input text-xs"
            />
            <input
              type="text"
              required
              value={ppAddr}
              onChange={(e) => setPpAddr(e.target.value)}
              placeholder="Address"
              className="gc-input text-xs"
            />
            <input
              type="text"
              required
              value={ppInstr}
              onChange={(e) => setPpInstr(e.target.value)}
              placeholder="Collection instructions"
              className="gc-input text-xs"
            />
            <button type="submit" className="gc-btn-primary w-full text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Pickup Hub
            </button>

            {editingStore && (
              <div className="border-t border-slate-100 pt-4 space-y-2.5">
                <div className="text-xs font-bold text-[var(--gc-primary)]">
                  Edit Store Rules: {editingStore.name}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={sMinOrder}
                    onChange={(e) => setSMinOrder(e.target.value)}
                    placeholder="Min Order ₹"
                    className="gc-input text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={sBaseFee}
                    onChange={(e) => setSBaseFee(e.target.value)}
                    placeholder="Delivery Fee ₹"
                    className="gc-input text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={sDoorstep}
                    onChange={(e) => setSDoorstep(e.target.value)}
                    placeholder="Doorstep +₹"
                    className="gc-input text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={sTax}
                    onChange={(e) => setSTax(e.target.value)}
                    placeholder="Tax %"
                    className="gc-input text-xs"
                  />
                </div>
                <select
                  value={sAlloc}
                  onChange={(e) => setSAlloc(e.target.value as DeliveryAllocationMethod)}
                  className="gc-input text-xs"
                >
                  <option value="EQUAL">Equal Sharing</option>
                  <option value="PROPORTIONAL">Proportional Sharing</option>
                  <option value="ADMIN_CONFIGURED">Admin Configured</option>
                </select>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => void handleSaveStore(e)}
                    className="gc-btn-primary flex-1 text-xs"
                  >
                    Save Store
                  </button>
                  <button type="button" onClick={() => setEditingStore(null)} className="gc-btn-outline text-xs">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--gc-ink)]">Partner Stores ({stores.length})</h3>
              {stores.map((s) => (
                <div key={s.id} className="gc-card p-4 text-xs flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <div className="font-bold text-[var(--gc-ink)]">{s.name} ({s.code})</div>
                    <div className="text-slate-500">
                      {s.communityName} · {s.defaultAllocationMethod} · Tax {s.taxRatePercent}%
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-semibold">Target {formatCurrency(s.minimumOrderValue)}</div>
                      <div className="text-[var(--gc-primary)]">
                        Fee {formatCurrency(s.baseDeliveryFee)} (+{formatCurrency(s.doorstepSurcharge)} doorstep)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStore(s);
                        setSMinOrder(String(s.minimumOrderValue));
                        setSBaseFee(String(s.baseDeliveryFee));
                        setSDoorstep(String(s.doorstepSurcharge));
                        setSTax(String(s.taxRatePercent));
                        setSAlloc(s.defaultAllocationMethod);
                      }}
                      className="gc-btn-outline px-2.5 py-1.5 text-[11px]"
                    >
                      Edit Fees
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--gc-ink)]">Common Pickup Hubs ({pickupPoints.length})</h3>
              {pickupPoints.map((pp) => (
                <div key={pp.id} className="gc-card p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--gc-ink)]">{pp.name}</span>
                    <span className="rounded-full bg-[var(--gc-ivory)] px-2 py-0.5 text-[10px] font-bold text-[var(--gc-primary)]">
                      {pp.hubCategory.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{pp.communityName} · {pp.landmark} · {pp.addressText}</div>
                  <div className="text-slate-500 mt-0.5">{pp.instructions}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* User Management */}
      {tab === "users" && (
        <div className="space-y-2.5">
          {users.map((u) => (
            <div key={u.id} className="gc-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-[var(--gc-ink)]">
                  {u.fullName}{" "}
                  <span className="ml-1 rounded-full bg-[var(--gc-ivory)] px-2 py-0.5 text-[10px] text-[var(--gc-primary)]">
                    {u.role}
                  </span>
                </div>
                <div className="text-slate-500">
                  {u.email} · {u.phone} · {u.primaryCommunity?.name || "No community"}
                </div>
              </div>
              <button
                type="button"
                disabled={u.role === "ADMIN"}
                onClick={() => void handleToggleUser(u)}
                className="gc-btn-outline text-xs"
              >
                {u.enabled ? "Enabled (Click to Disable)" : "Disabled (Click to Enable)"}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Reports */}
      {tab === "reports" && overview && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <div className="gc-card-mustard p-5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#11110F] font-semibold">
              <BarChart3 className="h-4 w-4 text-[#11110F]" />
              Order Volume (GMV)
            </div>
            <div className="gc-numeral text-3xl font-semibold text-[#11110F]">
              {formatCurrency(overview.totalGrossMerchandiseValue)}
            </div>
            <div className="text-[11px] text-[#11110F]/80">{overview.totalOrders} total individual orders</div>
          </div>

          <div className="gc-card-navy p-5 space-y-1">
            <div className="text-xs text-[#F3F0E7]/85 font-semibold">Group Participation Rate</div>
            <div className="gc-numeral text-3xl font-semibold text-[#F3F0E7]">
              {overview.groupParticipationRatePercent}%
            </div>
            <div className="text-[11px] text-[#E8E4D9]">Of {overview.totalUsers} registered users</div>
          </div>

          <div className="gc-card-burgundy p-5 space-y-1">
            <div className="text-xs text-[#F3F0E7]/85 font-semibold">Average Members / Group</div>
            <div className="gc-numeral text-3xl font-semibold text-[#F3F0E7]">{overview.averageGroupSize}</div>
            <div className="text-[11px] text-[#E8E4D9]">Across {groups.length} total groups</div>
          </div>

          <div className="gc-card-forest p-5 space-y-1">
            <div className="text-xs font-semibold text-[#C59A42]">Estimated Customer Savings</div>
            <div className="gc-numeral text-3xl font-semibold text-[#F3F0E7]">
              {formatCurrency(overview.estimatedNeighbourDeliverySavings)}
            </div>
            <div className="text-[11px] text-[#E8E4D9]">Saved vs standalone store delivery charges</div>
          </div>
        </div>
      )}
    </div>
  );
}
