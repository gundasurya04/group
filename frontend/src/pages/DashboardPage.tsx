import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Clock,
  MapPin,
  PackageCheck,
  Search,
  Settings,
  ShoppingBasket,
  Sparkles,
  Users,
} from "lucide-react";
import { catalogApi, groupApi, notificationApi, orderApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useLocationContext } from "../context/LocationContext";
import { GroupCard } from "../components/GroupCard";
import { StatusBadge } from "../components/StatusBadge";
import type { GroupOrder, NotificationItem, Order } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

export function DashboardPage() {
  const { user } = useAuth();
  const { cart } = useCart();
  const { selectedCommunity } = useLocationContext();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [nearbyGroups, setNearbyGroups] = useState<GroupOrder[]>([]);
  const [myGroups, setMyGroups] = useState<GroupOrder[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!user) return;
    const communityFilter = selectedCommunity?.id ?? user.primaryCommunity?.id;
    void Promise.all([
      catalogApi.categories(),
      groupApi.list({ communityId: communityFilter, activeOnly: true }),
      groupApi.myGroups(),
      orderApi.list(),
      notificationApi.list(),
    ]).then(([cats, nearby, mine, orders, notifs]) => {
      setCategories(cats);
      setNearbyGroups(nearby.slice(0, 3));
      setMyGroups(mine);
      setMyOrders(orders);
      setNotifications(notifs.slice(0, 4));
    });
  }, [user, selectedCommunity?.id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="gc-card p-8 space-y-3">
          <h1 className="text-xl font-bold text-[var(--gc-ink)]">Login to open your GroupCart Dashboard</h1>
          <Link to="/auth" className="gc-btn-primary">
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  const activeGroupsCount = myGroups.filter(
    (g) => g.status === "OPEN" || g.status === "FULL" || g.status === "PENDING_CONFIRMATION" || g.status === "CONFIRMED"
  ).length;
  const pendingConfirmationsCount = myGroups.filter(
    (g) => g.status === "PENDING_CONFIRMATION" && !g.checkedOutByCurrentUser
  ).length;
  const completedOrdersCount = myOrders.filter((o) => o.status === "COMPLETED").length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/catalog?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Welcome Header & Search */}
      <div className="gc-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--gc-primary)]">
            <MapPin className="h-3.5 w-3.5" />
            Selected Neighbourhood: {selectedCommunity?.name || user.primaryCommunity?.name || "All Communities"}
          </div>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[var(--gc-ink)]">
            Welcome back, <em className="italic font-medium text-[var(--gc-primary)]">{user.fullName.split(" ")[0]}</em>!
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Track your active neighbourhood pools, confirm targets, and manage your grocery orders.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-72">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search milk, bread, eggs..."
              className="gc-input pl-10"
            />
          </div>
          <button type="submit" className="gc-btn-primary text-xs">
            Search
          </button>
        </form>
      </div>

      {/* Summary KPI Cards: Primary (Forest Green), Secondary (Burgundy), Additional (Mustard & Navy) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="gc-card-forest p-4">
          <div className="flex items-center justify-between text-xs text-[#F3F0E7]/85 font-semibold">
            <span>Active Group Orders</span>
            <Users className="h-4 w-4 text-[#C59A42]" />
          </div>
          <div className="mt-1 gc-numeral text-3xl font-semibold text-[#F3F0E7]">{activeGroupsCount}</div>
          <Link to="/groups" className="mt-1 inline-block text-[11px] font-semibold text-[#E8E4D9] hover:underline">
            Explore pools →
          </Link>
        </div>

        <div className="gc-card-burgundy p-4">
          <div className="flex items-center justify-between text-xs text-[#F3F0E7]/85 font-semibold">
            <span>Total Orders</span>
            <PackageCheck className="h-4 w-4 text-[#F3F0E7]" />
          </div>
          <div className="mt-1 gc-numeral text-3xl font-semibold text-[#F3F0E7]">{myOrders.length}</div>
          <Link to="/orders" className="mt-1 inline-block text-[11px] font-semibold text-[#E8E4D9] hover:underline">
            View history →
          </Link>
        </div>

        <div className="gc-card-mustard p-4">
          <div className="flex items-center justify-between text-xs text-[#11110F] font-semibold">
            <span>Pending Confirmations</span>
            <Clock className="h-4 w-4 text-[#11110F]" />
          </div>
          <div className="mt-1 gc-numeral text-3xl font-semibold text-[#11110F]">{pendingConfirmationsCount}</div>
          <span className="text-[11px] text-[#11110F]/80">Groups awaiting your checkout</span>
        </div>

        <div className="gc-card-navy p-4">
          <div className="flex items-center justify-between text-xs text-[#F3F0E7]/90 font-semibold">
            <span>Completed Orders</span>
            <Sparkles className="h-4 w-4 text-[#C59A42]" />
          </div>
          <div className="mt-1 gc-numeral text-3xl font-semibold text-[#F3F0E7]">{completedOrdersCount}</div>
          <Link to="/account" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#E8E4D9] hover:underline">
            <Settings className="h-3 w-3" /> Account settings
          </Link>
        </div>
      </div>

      {/* Category Shortcuts + Cart Snapshot */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 gc-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--gc-ink)]">
              Shop by <em className="italic font-medium text-[var(--gc-primary)]">Category</em>
            </h2>
            <Link to="/catalog" className="text-xs font-semibold text-[var(--gc-primary)] hover:underline">
              Full Catalog
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Link
                key={cat}
                to={`/catalog?category=${encodeURIComponent(cat)}`}
                className="rounded-xl bg-[var(--gc-ivory)] px-3.5 py-2 text-xs font-bold text-[var(--gc-primary)] hover:bg-[var(--gc-ivory)] transition"
              >
                {cat}
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 gc-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--gc-ink)]">
              <ShoppingBasket className="h-4 w-4 text-[var(--gc-primary)]" />
              Current Cart
            </span>
            <span className="gc-numeral text-base font-semibold text-[var(--gc-primary)]">{formatCurrency(cart?.subtotal ?? 0)}</span>
          </div>
          <div className="text-xs text-slate-600">
            {cart && cart.totalItemCount > 0
              ? `${cart.totalItemCount} item(s) from ${cart.storeName}`
              : "Your cart is currently empty."}
          </div>
          <div className="flex gap-2">
            <Link to="/cart" className="gc-btn-primary flex-1 text-xs py-2">
              Open Cart
            </Link>
            <Link to="/groups" className="gc-btn-secondary flex-1 text-xs py-2">
              Find Nearby Group
            </Link>
          </div>
        </div>
      </div>

      {/* Nearby Group Orders */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--gc-ink)]">
            Nearby <em className="italic font-medium text-[var(--gc-primary)]">Group Orders</em>
          </h2>
          <Link to="/groups" className="text-xs font-semibold text-[var(--gc-primary)] hover:underline">
            See all groups →
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {nearbyGroups.map((g) => (
            <GroupCard
              key={g.id}
              group={g}
              onJoin={async (id) => {
                await groupApi.join(id);
                navigate(`/groups/${id}`);
              }}
            />
          ))}
        </div>
      </section>

      {/* Recent Orders & Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="gc-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--gc-ink)]">
              My <em className="italic font-medium text-[var(--gc-primary)]">Recent Orders</em>
            </h2>
            <Link to="/orders" className="text-xs font-semibold text-[var(--gc-primary)] hover:underline">
              Track All <ArrowRight className="inline h-3 w-3" />
            </Link>
          </div>
          {myOrders.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No orders placed yet.</p>
          ) : (
            <div className="space-y-2.5">
              {myOrders.slice(0, 3).map((o) => (
                <div key={o.id} className="rounded-xl border border-slate-100 bg-[var(--gc-bg)] p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[var(--gc-ink)]">{o.orderNumber}</div>
                    <div className="text-slate-500">{o.storeName} · {o.groupCode}</div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="gc-numeral font-semibold text-[var(--gc-ink)]">{formatCurrency(o.totalAmount)}</div>
                    <StatusBadge status={o.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="gc-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold text-[var(--gc-ink)]">
              <Bell className="h-4 w-4 text-[var(--gc-primary)]" />
              Recent <em className="italic font-medium text-[var(--gc-primary)]">Notifications</em>
            </h2>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No notifications yet.</p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3 text-xs ${
                    n.isRead ? "border-slate-100 bg-[var(--gc-bg)]" : "border-[var(--gc-primary)] bg-[var(--gc-ivory)]"
                  }`}
                >
                  <div className="font-bold text-[var(--gc-ink)]">{n.title}</div>
                  <p className="text-slate-600 mt-0.5">{n.message}</p>
                  <div className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
