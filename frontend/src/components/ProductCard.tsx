import { useState } from "react";
import {
  Apple,
  Coffee,
  Cookie,
  Croissant,
  Egg,
  Milk,
  Minus,
  Package,
  Plus,
  ShoppingBasket,
  Sparkles,
  Store as StoreIcon,
  Utensils,
} from "lucide-react";
import type { Product } from "../types";
import { useCart } from "../context/CartContext";
import { formatCurrency } from "../utils/format";

function ProductArtwork({ name, category }: { name: string; category: string }) {
  const n = name.toLowerCase();
  const c = category.toLowerCase();
  let Icon = ShoppingBasket;
  let gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#064C3B]";
  let accent = "bg-[#064C3B]";

  if (n.includes("milk") || n.includes("curd") || n.includes("butter") || c.includes("dairy")) {
    Icon = Milk;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#064C3B]";
    accent = "bg-[#064C3B]";
  } else if (n.includes("egg") || c.includes("egg")) {
    Icon = Egg;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#74302A]";
    accent = "bg-[#74302A]";
  } else if (n.includes("bread") || n.includes("pav") || c.includes("bakery")) {
    Icon = Croissant;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#7B634E]";
    accent = "bg-[#C59A42]";
  } else if (n.includes("banana") || n.includes("apple") || c.includes("fruit")) {
    Icon = Apple;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#064C3B]";
    accent = "bg-[#064C3B]";
  } else if (n.includes("tomato") || n.includes("onion") || n.includes("spinach") || c.includes("vegetable")) {
    Icon = Utensils;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#064C3B]";
    accent = "bg-[#74302A]";
  } else if (n.includes("tea") || n.includes("coffee") || n.includes("juice") || c.includes("beverage")) {
    Icon = Coffee;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#172D55]";
    accent = "bg-[#172D55]";
  } else if (n.includes("biscuit") || n.includes("makhana") || c.includes("snack")) {
    Icon = Cookie;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#74302A]";
    accent = "bg-[#C59A42]";
  } else {
    Icon = Package;
    gradient = "from-[#F3F0E7] to-[#E8E4D9] text-[#11110F]";
    accent = "bg-[#172D55]";
  }

  return (
    <div
      className={`relative flex h-36 flex-col items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${gradient}`}
    >
      <div className={`absolute -right-5 -top-5 h-20 w-20 rounded-full ${accent} opacity-90`} />
      <div className="absolute -bottom-6 -left-6 h-24 w-24 rounded-full bg-[#F3F0E7]/65" />
      <Icon className="relative h-12 w-12 stroke-[1.6]" />
      <span className="relative mt-2 rounded-full bg-[#FAF8F3]/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#11110F]">
        {category}
      </span>
    </div>
  );
}

export function ProductCard({
  product,
  onAdd,
  adding,
}: {
  product: Product;
  onAdd: (product: Product, qty: number) => void;
  adding?: boolean;
}) {
  const { cart, updateCartItem } = useCart();
  const [localQty, setLocalQty] = useState(1);

  const inCartItem = cart?.items.find((i) => i.productId === product.id);
  const discountPct =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  return (
    <div className="gc-card flex flex-col justify-between p-4 hover:border-[var(--gc-primary)] hover:shadow-soft">
      <div>
        <div className="relative">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-36 w-full rounded-xl object-cover"
            />
          ) : (
            <ProductArtwork name={product.name} category={product.category} />
          )}
          {product.badge && (
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#FAF8F3]/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#064C3B] shadow-sm border border-[#DAD3C3]">
              <Sparkles className="h-2.5 w-2.5" />
              {product.badge}
            </span>
          )}
          {discountPct > 0 && (
            <span className="absolute right-2.5 top-2.5 rounded-full bg-[#74302A] px-2 py-0.5 text-[11px] font-semibold text-[#F3F0E7] shadow-sm">
              {discountPct}% OFF
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-medium text-[#064C3B]">
          <span className="inline-flex items-center gap-1 truncate min-w-0">
            <StoreIcon className="h-3 w-3 shrink-0" />
            <span className="truncate">{product.storeName}</span>
          </span>
          <span className="rounded-md bg-[#E8E4D9] px-1.5 py-0.5 font-semibold text-[#11110F] whitespace-nowrap shrink-0">
            {product.unitLabel}
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-[17px] font-semibold text-[var(--gc-ink)] leading-snug line-clamp-1">{product.name}</h3>
        <p className="mt-1 text-xs text-slate-500 line-clamp-2 min-h-[2rem] leading-relaxed">{product.description}</p>
      </div>

      <div className="mt-4 space-y-2.5 pt-3 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className="gc-numeral text-xl font-semibold text-[var(--gc-ink)]">{formatCurrency(product.price)}</span>
            {product.mrp > product.price && (
              <span className="text-xs text-slate-400 line-through">{formatCurrency(product.mrp)}</span>
            )}
          </div>
          <span
            className={`text-[11px] font-semibold ${
              product.stockQuantity > 0 ? "text-[#064C3B]" : "text-[#74302A]"
            }`}
          >
            {product.stockQuantity > 0 ? `In stock (${product.stockQuantity})` : "Out of stock"}
          </span>
        </div>

        {inCartItem ? (
          <div className="flex items-center justify-between rounded-xl border border-[var(--gc-primary)] bg-[var(--gc-ivory)] px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => void updateCartItem(inCartItem.id, inCartItem.quantity - 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[var(--gc-primary)] shadow-sm hover:bg-slate-50"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="text-xs font-semibold text-[var(--gc-ink)]">
              {inCartItem.quantity} in cart
            </span>
            <button
              type="button"
              onClick={() => void updateCartItem(inCartItem.id, inCartItem.quantity + 1)}
              disabled={inCartItem.quantity >= product.stockQuantity}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[var(--gc-primary)] shadow-sm hover:bg-slate-50 disabled:opacity-40"
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-200 bg-[var(--gc-bg)] px-1.5 py-1">
              <button
                type="button"
                onClick={() => setLocalQty((q) => Math.max(1, q - 1))}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-600 hover:bg-white"
                aria-label="Decrease quantity"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="w-6 text-center text-xs font-semibold text-[var(--gc-ink)]">{localQty}</span>
              <button
                type="button"
                onClick={() => setLocalQty((q) => Math.min(product.stockQuantity || 99, q + 1))}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-600 hover:bg-white"
                aria-label="Increase quantity"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onAdd(product, localQty);
                setLocalQty(1);
              }}
              disabled={adding || product.stockQuantity <= 0}
              className="gc-btn-primary flex-1 px-3 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add to Cart
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
