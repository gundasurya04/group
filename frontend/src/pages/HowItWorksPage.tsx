import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, MapPin, ShieldCheck, ShoppingBasket, Truck, Users } from "lucide-react";

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="inline-flex rounded-full bg-[var(--gc-ivory)] px-3 py-1 text-xs font-bold text-[var(--gc-primary)]">
          GroupCart Guide
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--gc-ink)]">
          How <em className="italic font-medium text-[var(--gc-primary)]">GroupCart</em> Works
        </h1>
        <p className="text-sm text-slate-600">
          Buying a ₹30 milk packet shouldn’t cost ₹30 in delivery fees. GroupCart connects compatible
          neighbourhood orders so neighbours unlock store minimums together.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {[
          {
            icon: ShoppingBasket,
            title: "1. Pick Groceries from a Local Store",
            body: "Add fresh milk, bread, eggs, curd, fruits, vegetables, or household items to your private cart. Your items and prices stay separate.",
          },
          {
            icon: Users,
            title: "2. Find Nearby Group or Join Existing Pool",
            body: "Use automatic matching ('Find Nearby Group') or browse active groups in your gated complex or street zone matching your store, delivery mode, and closing window.",
          },
          {
            icon: CheckCircle2,
            title: "3. Unlock Store Minimum Order Value",
            body: "Once neighbours’ combined carts hit the store’s minimum target (for example, ₹180 + ₹50 = ₹230 on a ₹200 target), the group moves into Confirmation.",
          },
          {
            icon: Truck,
            title: "4. Confirm, Pay & Share Delivery Expenses",
            body: "Choose a Common Pickup Point (clubhouse, security desk, or local hub) or individual Doorstep Delivery. Delivery charges are split by equal, proportional, or admin rules.",
          },
        ].map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="gc-card p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--gc-ivory)] text-[var(--gc-primary)]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-display text-lg font-semibold text-[var(--gc-ink)]">{step.title}</h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{step.body}</p>
            </div>
          );
        })}
      </div>

      <div className="gc-card p-6 bg-[var(--gc-ivory)] border-[var(--gc-primary)] space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--gc-primary)]">
          <ShieldCheck className="h-5 w-5" />
          Important Business &amp; Privacy Rules
        </div>
        <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--gc-ink)] list-disc pl-5">
          <li>Minimum order thresholds and delivery savings depend on actual configured store and partner charges—never automatic free delivery.</li>
          <li>Individual doorstep delivery preserves separate customer packages and clearly displays last-mile surcharges.</li>
          <li>Other group members only see your masked display name and order value—never your flat number, street address, phone, or product list.</li>
        </ul>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link to="/catalog" className="gc-btn-primary text-xs">
            Start Shopping <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link to="/groups" className="gc-btn-outline text-xs">
            <MapPin className="h-3.5 w-3.5 text-[var(--gc-primary)]" /> Explore Nearby Groups
          </Link>
        </div>
      </div>
    </div>
  );
}
