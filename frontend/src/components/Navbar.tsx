import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  Home,
  LayoutDashboard,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  PackageCheck,
  ShieldCheck,
  ShoppingBasket,
  Store,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useLocationContext } from "../context/LocationContext";
import { notificationApi } from "../api/endpoints";
import type { NotificationItem } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

export function Navbar() {
  const { user, logout } = useAuth();
  const { cart, unreadNotifications, refreshNotifications } = useCart();
  const { communities, selectedCommunityId, setSelectedCommunityId } = useLocationContext();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const toggleNotif = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && user) {
      try {
        const data = await notificationApi.list();
        setNotifications(data);
      } catch {
        // ignore
      }
    }
  };

  const handleMarkAllRead = async () => {
    await notificationApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await refreshNotifications();
  };

  const handleMarkOne = async (id: number) => {
    await notificationApi.markRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await refreshNotifications();
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2 py-1.5 rounded-xl text-xs xl:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? "bg-[var(--gc-ivory)] text-[var(--gc-primary)]"
        : "text-[var(--gc-ink)] hover:bg-[var(--gc-ivory)] hover:text-[var(--gc-primary)]"
    }`;

  return (
    <>
      <header
        style={{ backgroundColor: "color-mix(in srgb, var(--gc-surface) 94%, transparent)" }}
        className="sticky top-0 z-40 border-b border-[var(--gc-border)] backdrop-blur-md transition-colors duration-300"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <div
                style={{ backgroundColor: "var(--gc-primary)", color: "var(--gc-primary-ink)" }}
                className="flex h-8 w-8 items-center justify-center rounded-lg"
              >
                <Leaf className="h-4 w-4" />
              </div>
              <span className="font-display text-lg font-semibold text-[var(--gc-ink)] tracking-tight">GroupCart</span>
            </Link>

            <nav className="hidden lg:flex items-center gap-1 ml-1">
              <NavLink to="/" className={navLinkClass} end>
                Home
              </NavLink>
              <NavLink to="/catalog" className={navLinkClass}>
                Shop Groceries
              </NavLink>
              <NavLink to="/groups" className={navLinkClass}>
                Group Orders
              </NavLink>
              <NavLink to="/how-it-works" className={navLinkClass}>
                How It Works
              </NavLink>
              <NavLink to="/about" className={navLinkClass}>
                About Us
              </NavLink>
              {user && (
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
              )}
              {user?.role === "ADMIN" && (
                <NavLink to="/admin" className={navLinkClass}>
                  <span className="inline-flex items-center gap-1 text-[var(--gc-primary)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin
                  </span>
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Location selector */}
            <div className="hidden xl:flex items-center gap-1.5 rounded-xl border border-[var(--gc-border)] bg-[var(--gc-ivory)] px-2.5 py-1.5 text-xs shrink-0">
              <MapPin className="h-3.5 w-3.5 text-[var(--gc-primary)] shrink-0" />
              <select
                aria-label="Select neighbourhood"
                value={selectedCommunityId ?? ""}
                onChange={(e) => setSelectedCommunityId(e.target.value ? Number(e.target.value) : null)}
                className="bg-transparent text-xs font-semibold text-[var(--gc-ink)] focus:outline-none max-w-[210px] truncate cursor-pointer"
              >
                {communities.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[var(--gc-surface)] text-[var(--gc-ink)]">
                    {c.name} ({c.communityType === "GATED" ? "Gated" : "Non-Gated"})
                  </option>
                ))}
              </select>
            </div>

            {user ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => void toggleNotif()}
                    aria-label="Notifications"
                    className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[var(--gc-ink)] hover:border-[var(--gc-primary)] hover:bg-[var(--gc-ivory)]"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotifications > 0 && (
                      <span className="gc-numeral absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--gc-primary)] px-1 text-[11px] font-semibold text-white">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[var(--gc-ivory)] bg-white p-4 shadow-xl z-50">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="font-display text-base font-semibold text-[var(--gc-ink)]">
                          Notifications
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleMarkAllRead()}
                          className="text-xs font-semibold text-[var(--gc-primary)] hover:underline"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="mt-2 max-h-80 space-y-2 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              onClick={() => {
                                if (!n.isRead) void handleMarkOne(n.id);
                                if (n.groupOrderId) {
                                  setNotifOpen(false);
                                  navigate(`/groups/${n.groupOrderId}`);
                                }
                              }}
                              className={`cursor-pointer rounded-xl p-2.5 text-xs transition-colors ${
                                n.isRead
                                  ? "bg-[var(--gc-bg)] text-slate-600"
                                  : "bg-[var(--gc-ivory)] text-[var(--gc-ink)] border border-[var(--gc-primary)]"
                              }`}
                            >
                              <div className="font-semibold">{n.title}</div>
                              <p className="mt-0.5 text-[11px] leading-relaxed">{n.message}</p>
                              <div className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  to="/cart"
                  aria-label="Shopping cart"
                  className="flex items-center gap-1.5 rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] px-3 py-2 text-xs font-semibold text-[var(--gc-primary)] hover:bg-[var(--gc-ivory)]"
                >
                  <ShoppingBasket className="h-4 w-4" />
                  <span className="gc-numeral">{cart?.totalItemCount ?? 0}</span>
                  {cart && cart.subtotal > 0 && (
                    <span className="hidden sm:inline gc-numeral">· {formatCurrency(cart.subtotal)}</span>
                  )}
                </Link>

                <Link
                  to="/account"
                  className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[var(--gc-ink)] hover:bg-[var(--gc-bg)]"
                >
                  <UserIcon className="h-4 w-4 text-[var(--gc-primary)]" />
                  <span className="max-w-[90px] truncate">{user.fullName.split(" ")[0]}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate("/auth");
                  }}
                  title="Sign out"
                  className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--gc-border)] text-[var(--gc-muted)] hover:bg-[#74302A]/10 hover:text-[#74302A]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/cart"
                  aria-label="Shopping cart"
                  className="flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 bg-white text-[var(--gc-ink)] hover:bg-[var(--gc-ivory)]"
                >
                  <ShoppingBasket className="h-4 w-4 text-[var(--gc-primary)]" />
                </Link>
                <Link to="/auth" className="gc-btn-primary text-xs px-3.5 py-2.5">
                  Login / Sign Up
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[var(--gc-ink)]"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[var(--gc-ivory)] bg-white px-4 py-3 lg:hidden space-y-1">
            <div className="pb-2 mb-2 border-b border-slate-100">
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Neighbourhood</label>
              <select
                value={selectedCommunityId ?? ""}
                onChange={(e) => setSelectedCommunityId(e.target.value ? Number(e.target.value) : null)}
                className="gc-input text-xs py-2"
              >
                {communities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.communityType === "GATED" ? "Gated" : "Non-Gated"})
                  </option>
                ))}
              </select>
            </div>
            <NavLink to="/" onClick={() => setMobileOpen(false)} className={navLinkClass} end>
              <div className="py-1">Home</div>
            </NavLink>
            <NavLink to="/catalog" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <div className="py-1">Shop Groceries</div>
            </NavLink>
            <NavLink to="/groups" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <div className="py-1">Group Orders</div>
            </NavLink>
            <NavLink to="/how-it-works" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <div className="py-1">How It Works</div>
            </NavLink>
            <NavLink to="/about" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <div className="py-1">About Us</div>
            </NavLink>
            {user && (
              <>
                <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <div className="py-1">Customer Dashboard</div>
                </NavLink>
                <NavLink to="/orders" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <div className="py-1">Order Tracking</div>
                </NavLink>
                <NavLink to="/account" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <div className="py-1">Profile & Addresses</div>
                </NavLink>
                {user.role === "ADMIN" && (
                  <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                    <div className="py-1">Admin Dashboard</div>
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                    navigate("/auth");
                  }}
                  className="w-full text-left px-3 py-2 text-sm font-semibold text-[#74302A]"
                >
                  Sign Out
                </button>
              </>
            )}
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 flex items-center justify-around border-t border-[var(--gc-ivory)] bg-white py-2 shadow-lg md:hidden">
        <Link to="/" className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-[var(--gc-ink)]">
          <Home className="h-4 w-4 text-[var(--gc-primary)]" />
          Home
        </Link>
        <Link to="/catalog" className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-[var(--gc-ink)]">
          <Store className="h-4 w-4 text-[var(--gc-primary)]" />
          Shop
        </Link>
        <Link to="/groups" className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-[var(--gc-ink)]">
          <Users className="h-4 w-4 text-[var(--gc-primary)]" />
          Groups
        </Link>
        <Link to="/cart" className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-[var(--gc-ink)]">
          <ShoppingBasket className="h-4 w-4 text-[var(--gc-primary)]" />
          Cart ({cart?.totalItemCount ?? 0})
        </Link>
        <Link
          to={user ? "/dashboard" : "/auth"}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-[var(--gc-ink)]"
        >
          {user ? <LayoutDashboard className="h-4 w-4 text-[var(--gc-primary)]" /> : <PackageCheck className="h-4 w-4 text-[var(--gc-primary)]" />}
          {user ? "Dashboard" : "Login"}
        </Link>
      </nav>
    </>
  );
}
