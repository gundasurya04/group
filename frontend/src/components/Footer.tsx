import { Link } from "react-router-dom";
import { Leaf, Mail, Phone } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-[var(--gc-border)] bg-[var(--gc-surface)] pb-16 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--gc-primary)] text-white">
                <Leaf className="h-4 w-4" />
              </div>
              <div>
                <div className="font-display text-lg font-semibold text-[var(--gc-ink)]">GroupCart</div>
                <div className="gc-serif-italic text-xs text-[var(--gc-primary)]">Shop Together. Save Together.</div>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Smart neighbourhood grocery group-buying across gated &amp; non-gated communities.
              Delivery benefits depend on participating stores and delivery partners.
            </p>
          </div>

          <div>
            <h4 className="font-display italic text-sm font-semibold text-[var(--gc-ink)]">Platform</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li><Link to="/catalog" className="hover:text-[var(--gc-primary)]">Shop Groceries</Link></li>
              <li><Link to="/groups" className="hover:text-[var(--gc-primary)]">Explore Group Orders</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[var(--gc-primary)]">How It Works</Link></li>
              <li><Link to="/about" className="hover:text-[var(--gc-primary)]">About Us</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display italic text-sm font-semibold text-[var(--gc-ink)]">Support &amp; Trust</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li><Link to="/how-it-works" className="hover:text-[var(--gc-primary)]">Help &amp; FAQ</Link></li>
              <li><Link to="/about" className="hover:text-[var(--gc-primary)]">Terms of Service</Link></li>
              <li><Link to="/about" className="hover:text-[var(--gc-primary)]">Privacy Protection</Link></li>
              <li><Link to="/orders" className="hover:text-[var(--gc-primary)]">Order Tracking</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display italic text-sm font-semibold text-[var(--gc-ink)]">Contact</h4>
            <div className="mt-3 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[var(--gc-primary)]" />
                <span>hello@groupcart.local</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[var(--gc-primary)]" />
                <span>+91 80 4123 9900</span>
              </div>
              <div className="flex gap-2 pt-2">
                <a href="#social-ig" onClick={(e) => e.preventDefault()} className="rounded-lg bg-[var(--gc-ivory)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gc-primary)]">Instagram</a>
                <a href="#social-x" onClick={(e) => e.preventDefault()} className="rounded-lg bg-[var(--gc-ivory)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gc-primary)]">X / Twitter</a>
                <a href="#social-in" onClick={(e) => e.preventDefault()} className="rounded-lg bg-[var(--gc-ivory)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gc-primary)]">LinkedIn</a>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-[var(--gc-border)] pt-5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>© 2026 GroupCart — Shop Together. Save Together.</span>
          <span>Simulated Payment &amp; Delivery Sandbox Mode for Prototype Demonstration</span>
        </div>
      </div>
    </footer>
  );
}
