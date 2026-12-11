import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Apple,
  ArrowRight,
  Check,
  Coffee,
  Cookie,
  Croissant,
  MapPin,
  Milk,
  Package,
  Utensils,
} from "lucide-react";
import { catalogApi, groupApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useLocationContext } from "../context/LocationContext";
import { GroupCard } from "../components/GroupCard";
import { ProductCard } from "../components/ProductCard";
import type { GroupOrder, Product } from "../types";

const CATEGORIES = [
  { label: "Milk and dairy", display: "Dairy", icon: Milk },
  { label: "Fruits", display: "Fruits", icon: Apple },
  { label: "Vegetables", display: "Vegetables", icon: Utensils },
  { label: "Bread and bakery", display: "Bakery", icon: Croissant },
  { label: "Snacks", display: "Snacks", icon: Cookie },
  { label: "Beverages", display: "Beverages", icon: Coffee },
  { label: "Household products", display: "Household", icon: Package },
];

const SIGNATURE_NAMES = ["Milk packet", "Bread", "Eggs", "Bananas"];

export function HomePage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { communities, selectedCommunityId, setSelectedCommunityId } = useLocationContext();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [groups, setGroups] = useState<GroupOrder[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<number | null>(null);

  useEffect(() => {
    void Promise.all([catalogApi.products(), groupApi.list({ activeOnly: true })])
      .then(([prodList, groupList]) => {
        setProducts(prodList);
        setGroups(groupList.slice(0, 3));
      })
      .catch(() => {});
  }, [user]);

  const featuredProducts = useMemo(() => {
    const picked: Product[] = [];
    for (const target of SIGNATURE_NAMES) {
      const match = products.find((p) => p.name.toLowerCase() === target.toLowerCase());
      if (match) picked.push(match);
    }
    for (const p of products) {
      if (picked.length >= 4) break;
      if (!picked.some((existing) => existing.id === p.id)) picked.push(p);
    }
    return picked.slice(0, 4);
  }, [products]);

  const handleQuickAdd = async (product: Product, qty: number) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    try {
      await addToCart(product.id, qty, false);
      setBannerMsg(`Added ${qty} × ${product.name} to cart.`);
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes("Clear your cart or confirm switching stores")) {
        if (window.confirm(`${msg}\n\nSwitch cart to ${product.storeName}?`)) {
          await addToCart(product.id, qty, true);
          setBannerMsg(`Added ${product.name} to cart.`);
        }
      } else {
        setBannerMsg(msg);
      }
    }
  };

  const handleJoinGroup = async (groupId: number) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setJoiningId(groupId);
    try {
      await groupApi.join(groupId);
      navigate(`/groups/${groupId}`);
    } catch (err) {
      setBannerMsg(extractErrorMessage(err));
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-3 pb-10 sm:px-6 lg:px-8 space-y-12">
      {bannerMsg && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] px-4 py-2.5 text-sm font-medium text-[var(--gc-ink)]">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-xs font-bold text-[var(--gc-primary)] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Full-Viewport Editorial Hero */}
      <section className="grid gap-8 lg:gap-12 lg:grid-cols-12 items-center lg:min-h-[calc(100vh-6rem)] py-4">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-full bg-[var(--gc-ivory)] px-3.5 py-1 text-xs font-semibold text-[var(--gc-primary)]">
              Shop Together. Save Together.
            </span>
            <span className="inline-block rounded-full bg-[var(--gc-burgundy)] px-3 py-1 text-[11px] font-semibold text-[#FFFDF7]">
              Local Group Pools
            </span>
          </div>

          <h1 className="pr-8 sm:pr-0 font-display text-3xl sm:text-[2.85rem] lg:text-[3.35rem] font-semibold leading-[1.1] tracking-[-0.015em] text-[var(--gc-ink)]">
            Why Shop Alone When You Can{" "}
            <em className="italic font-medium text-[var(--gc-primary)]">Shop Together?</em>
          </h1>

          <p className="text-sm sm:text-base text-[var(--gc-muted)] max-w-xl leading-relaxed">
            Combine everyday grocery orders with neighbours from the same village, colony or
            apartment store and split delivery costs fairly.
          </p>

          <div className="space-y-3 max-w-lg pt-1">
            <div className="relative">
              <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-[var(--gc-primary)] pointer-events-none" />
              <select
                aria-label="Choose neighbourhood community"
                value={selectedCommunityId ?? ""}
                onChange={(e) => setSelectedCommunityId(e.target.value ? Number(e.target.value) : null)}
                className="gc-input pl-10 font-medium cursor-pointer"
              >
                {communities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.communityType === "GATED" ? "Gated" : "Non-Gated"})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/catalog" className="gc-btn-primary px-6 py-3 text-sm">
                Start Shopping
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/groups" className="gc-btn-outline px-5 py-3 text-sm">
                Explore Group Orders
              </Link>
            </div>

            <p className="text-[11px] text-[var(--gc-muted)]">
              Tip: Pull the cord on the right edge anytime to reveal our bright sunlit &amp; vivid editorial variation.
            </p>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[var(--gc-border)] shadow-soft bg-[var(--gc-surface)]">
            <img
              src={`${import.meta.env.BASE_URL}images/hero-groupcart.jpg`}
              alt="Neighbours collecting shared grocery packages together"
              className="h-72 sm:h-96 lg:h-[440px] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Clean 4-Step Flow */}
      <section className="border-t border-[var(--gc-border)] pt-10 space-y-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[var(--gc-ink)]">
            How <em className="italic font-medium text-[var(--gc-primary)]">GroupCart</em> Works
          </h2>
          <Link to="/how-it-works" className="text-xs font-semibold text-[var(--gc-primary)] hover:underline">
            Learn more →
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { num: "1", title: "Pick groceries", text: "Add daily essentials starting from a ₹30 milk packet.", bg: "var(--gc-forest)", ink: "#FFFDF7" },
            { num: "2", title: "Match nearby", text: "Auto-join or pick an open neighbourhood pool.", bg: "var(--gc-burgundy)", ink: "#FFFDF7" },
            { num: "3", title: "Chat & hit target", text: "Discuss items live with neighbours until target unlocks.", bg: "var(--gc-mustard)", ink: "#11110F" },
            { num: "4", title: "Split delivery", text: "Pay securely, collect thermal receipt & receive together.", bg: "var(--gc-navy)", ink: "#FFFDF7" },
          ].map((item) => (
            <div key={item.num} className="gc-card p-5 space-y-2">
              <div
                style={{ backgroundColor: item.bg, color: item.ink }}
                className="gc-numeral inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold"
              >
                {item.num}
              </div>
              <h3 className="font-display italic text-base font-medium text-[var(--gc-ink)]">{item.title}</h3>
              <p className="text-xs text-[var(--gc-muted)] leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories & Featured Everyday Groceries */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[var(--gc-ink)]">
            Everyday <em className="italic font-medium text-[var(--gc-primary)]">Groceries</em>
          </h2>
          <Link to="/catalog" className="text-xs font-semibold text-[var(--gc-primary)] hover:underline">
            Browse full catalog →
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.label}
                to={`/catalog?category=${encodeURIComponent(cat.label)}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gc-border)] bg-[var(--gc-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--gc-ink)] hover:border-[var(--gc-primary)] hover:bg-[var(--gc-ivory)] transition-colors"
              >
                <Icon className="h-3.5 w-3.5 text-[var(--gc-primary)]" />
                {cat.display}
              </Link>
            );
          })}
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={(prod, qty) => void handleQuickAdd(prod, qty)} />
          ))}
        </div>
      </section>

      {/* Nearby Group Orders */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[var(--gc-ink)]">
            Nearby <em className="italic font-medium text-[var(--gc-primary)]">Group Orders</em>
          </h2>
          <Link to="/groups" className="text-xs font-semibold text-[var(--gc-primary)] hover:underline">
            See all groups →
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <GroupCard
              key={g.id}
              group={g}
              onJoin={(id) => void handleJoinGroup(id)}
              joining={joiningId === g.id}
            />
          ))}
        </div>
      </section>

      {/* Primary Forest Green Smart Savings Summary Card */}
      <section className="gc-card-forest px-6 py-7 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F3F0E7]">
            Simple, private <em className="italic font-medium text-[#C59A42]">neighbourhood savings</em>
          </h2>
          <p className="text-xs text-[#F3F0E7]/85">
            Private home addresses and phone numbers remain hidden from other group members.
          </p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 text-xs font-medium text-[#F3F0E7] shrink-0">
          {[
            "Smart delivery charge splitting",
            "Live group chat & product sharing",
            "Common pickup rack or doorstep drop",
            "Animated receipt with Print & PDF",
          ].map((point) => (
            <div key={point} className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#C59A42] shrink-0" />
              <span>{point}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
