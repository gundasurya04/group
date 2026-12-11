import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, Search, ShoppingBasket, Store as StoreIcon } from "lucide-react";
import { catalogApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { ProductCard } from "../components/ProductCard";
import type { Product, Store } from "../types";
import { formatCurrency } from "../utils/format";

const CATEGORIES = [
  "Milk and dairy",
  "Fruits",
  "Vegetables",
  "Bread and bakery",
  "Eggs",
  "Snacks",
  "Beverages",
  "Household products",
];

export function CatalogPage() {
  const { user } = useAuth();
  const { cart, addToCart } = useCart();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<number | undefined>(() => {
    const raw = searchParams.get("storeId");
    return raw ? Number(raw) : undefined;
  });
  const [selectedCategory, setSelectedCategory] = useState<string>(() => searchParams.get("category") || "");
  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    void catalogApi.stores().then(setStores);
  }, []);

  useEffect(() => {
    setLoading(true);
    void catalogApi
      .products({
        storeId: selectedStoreId,
        category: selectedCategory || undefined,
        q: query.trim() || undefined,
      })
      .then(setProducts)
      .finally(() => setLoading(false));
  }, [selectedStoreId, selectedCategory, query]);

  const handleAdd = async (product: Product, qty: number) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setAddingId(product.id);
    setToast(null);
    try {
      await addToCart(product.id, qty, false);
      setToast({ type: "ok", text: `Added ${qty} × "${product.name}" to your cart.` });
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes("Clear your cart or confirm switching stores")) {
        if (window.confirm(`${msg}\n\nReplace current cart with items from ${product.storeName}?`)) {
          await addToCart(product.id, qty, true);
          setToast({ type: "ok", text: `Switched store to ${product.storeName} and added "${product.name}".` });
        }
      } else {
        setToast({ type: "err", text: msg });
      }
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--gc-ink)]">
            Shop Neighbourhood <em className="italic font-medium text-[var(--gc-primary)]">Groceries</em>
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            All prices are in Indian Rupees (₹) and managed directly by store administrators.
          </p>
        </div>

        {cart && cart.totalItemCount > 0 && (
          <button
            type="button"
            onClick={() => navigate("/cart")}
            className="gc-btn-primary text-xs"
          >
            <ShoppingBasket className="h-4 w-4" />
            Cart ({cart.totalItemCount}) · {formatCurrency(cart.subtotal)}
          </button>
        )}
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium border ${
            toast.type === "ok"
              ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] text-[var(--gc-ink)]"
              : "gc-alert-error"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.type === "ok" && <Check className="h-4 w-4 text-[var(--gc-primary)]" />}
            {toast.text}
          </span>
          <button type="button" onClick={() => setToast(null)} className="text-xs font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Store cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSelectedStoreId(undefined)}
          className={`rounded-2xl border p-4 text-left transition ${
            selectedStoreId === undefined
              ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] shadow-sm"
              : "border-slate-200 bg-white hover:border-[var(--gc-primary)]"
          }`}
        >
          <div className="font-display text-base font-semibold text-[var(--gc-ink)]">All Partner Stores</div>
          <div className="mt-1 text-xs text-slate-600">Browse all participating neighbourhood stores</div>
        </button>

        {stores.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSelectedStoreId(s.id)}
            className={`rounded-2xl border p-4 text-left transition ${
              selectedStoreId === s.id
                ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] shadow-sm"
                : "border-slate-200 bg-white hover:border-[var(--gc-primary)]"
            }`}
          >
            <div className="flex items-center gap-1.5 font-display text-base font-semibold text-[var(--gc-ink)]">
              <StoreIcon className="h-4 w-4 text-[var(--gc-primary)] shrink-0" />
              <span className="truncate">{s.name}</span>
            </div>
            <div className="mt-1 text-xs text-slate-600 font-normal">
              {s.communityName} · Target{" "}
              <span className="gc-numeral font-semibold text-[var(--gc-ink)]">{formatCurrency(s.minimumOrderValue)}</span>
            </div>
            <div className="mt-1 text-[11px] font-medium text-[var(--gc-primary)]">
              Delivery:{" "}
              <span className="gc-numeral font-semibold">{formatCurrency(s.baseDeliveryFee)}</span> ·{" "}
              {s.defaultAllocationMethod.replace(/_/g, " ")}
            </div>
          </button>
        ))}
      </div>

      {/* Search & Exact 8 Categories */}
      <div className="flex flex-col gap-3 bg-white p-4 rounded-2xl border border-[var(--gc-ivory)]">
        <div className="relative max-w-md">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search milk packet, bread, eggs, curd, rice, biscuits..."
            className="gc-input pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === ""
                ? "bg-[var(--gc-primary)] text-white"
                : "bg-[var(--gc-ivory)] text-[var(--gc-primary)] hover:bg-[var(--gc-ivory)]"
            }`}
          >
            All Categories
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory.toLowerCase() === cat.toLowerCase()
                  ? "bg-[var(--gc-primary)] text-white"
                  : "bg-[var(--gc-ivory)] text-[var(--gc-primary)] hover:bg-[var(--gc-ivory)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading groceries...</div>
      ) : products.length === 0 ? (
        <div className="gc-card p-10 text-center text-sm text-slate-500">
          No groceries match your current filters.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onAdd={(prod, qty) => void handleAdd(prod, qty)}
              adding={addingId === p.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
