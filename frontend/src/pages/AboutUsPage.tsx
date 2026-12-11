import { Link } from "react-router-dom";
import { Building2, HeartHandshake, Leaf, ShieldCheck } from "lucide-react";

export function AboutUsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="gc-card p-8 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--gc-ivory)] px-3 py-1 text-xs font-bold text-[var(--gc-primary)]">
          <Leaf className="h-3.5 w-3.5" />
          About GroupCart
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--gc-ink)]">
          Making Neighbourhood Grocery Shopping{" "}
          <em className="italic font-medium text-[var(--gc-primary)]">Smarter &amp; Fairer</em>
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          GroupCart – <strong>Shop Together. Save Together.</strong> was designed to eliminate wasteful
          single-item delivery charges while supporting local neighbourhood grocers and kirana partners.
          By pooling compatible baskets within gated apartments and non-gated streets, neighbours share
          delivery logistics cleanly without giving up individual order privacy or control.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="gc-card p-6 space-y-2">
          <Building2 className="h-6 w-6 text-[var(--gc-primary)]" />
          <h2 className="font-display italic text-lg font-semibold text-[var(--gc-ink)]">Gated &amp; Non-Gated Ready</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Tailored pickup hubs for apartment clubhouses and security gates, as well as local street
            collection counters and doorstep drops for independent homes.
          </p>
        </div>
        <div className="gc-card p-6 space-y-2">
          <HeartHandshake className="h-6 w-6 text-[var(--gc-primary)]" />
          <h2 className="font-display italic text-lg font-semibold text-[var(--gc-ink)]">Transparent Store Rules</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Supports equal sharing, proportional basket-weight sharing, and admin-configured splits based
            on real partner charges.
          </p>
        </div>
        <div className="gc-card p-6 space-y-2">
          <ShieldCheck className="h-6 w-6 text-[var(--gc-primary)]" />
          <h2 className="font-display italic text-lg font-semibold text-[var(--gc-ink)]">Privacy &amp; Security</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Server-side price validation, database transaction locking for group capacity, and strict
            privacy protection on addresses and phone numbers.
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <Link to="/catalog" className="gc-btn-primary text-xs">Browse Groceries</Link>
        <Link to="/groups" className="gc-btn-secondary text-xs">View Group Orders</Link>
      </div>
    </div>
  );
}
