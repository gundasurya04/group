import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Home, Leaf, Lock, Mail, MapPin, Phone, Sparkles, User as UserIcon } from "lucide-react";
import { authApi, communityApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Community, CommunityType } from "../types";

export function AuthPage() {
  const { user, setSession } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register state
  const [fullName, setFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [communityType, setCommunityType] = useState<CommunityType>("GATED");
  const [communityId, setCommunityId] = useState<number | undefined>(undefined);
  const [communityNameInput, setCommunityNameInput] = useState("");
  const [apartmentOrHouse, setApartmentOrHouse] = useState("");
  const [flatNumber, setFlatNumber] = useState("");
  const [locality, setLocality] = useState("");
  const [streetLine1, setStreetLine1] = useState("");
  const [postalCode, setPostalCode] = useState("");

  useEffect(() => {
    if (user) {
      navigate(user.role === "ADMIN" ? "/admin" : "/dashboard", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    void communityApi.list().then((list) => {
      setCommunities(list);
      const match = list.find((c) => c.communityType === communityType) ?? list[0];
      if (match) {
        setCommunityId(match.id);
        setCommunityNameInput(match.name);
        setPostalCode(match.postalCode);
      }
    });
  }, []);

  const handleCommunityTypeChange = (type: CommunityType) => {
    setCommunityType(type);
    const match = communities.find((c) => c.communityType === type);
    if (match) {
      setCommunityId(match.id);
      setCommunityNameInput(match.name);
      setPostalCode(match.postalCode);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.login({ email: loginEmail, password: loginPassword });
      setSession(res.accessToken, res.user);
      navigate(res.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const selectedComm = communities.find((c) => c.id === communityId);
      const res = await authApi.register({
        fullName,
        email: regEmail,
        password: regPassword,
        phone,
        communityId,
        communityType,
        communityNameInput: communityNameInput || selectedComm?.name,
        addressLabel: communityType === "GATED" ? "Apartment" : "Home",
        streetLine1: streetLine1 || selectedComm?.name || "Main Road",
        apartmentOrHouse: apartmentOrHouse || (communityType === "GATED" ? "Block A" : "House #1"),
        flatNumber: communityType === "GATED" ? flatNumber : undefined,
        locality: communityType === "NON_GATED" ? locality : undefined,
        postalCode: postalCode || selectedComm?.postalCode || "560038",
      });
      setSession(res.accessToken, res.user);
      navigate("/dashboard");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email: string, password: string) => {
    setMode("login");
    setLoginEmail(email);
    setLoginPassword(password);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-5">
        <div
          className="lg:col-span-2 gc-card-forest flex flex-col justify-between p-7 shadow-soft"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F3F0E7]/15 px-3 py-1 text-xs font-semibold text-[#F3F0E7]">
              <Leaf className="h-3.5 w-3.5 text-[#C59A42]" />
              GroupCart · Shop Together. Save Together.
            </div>
            <h1 className="mt-4 font-display text-3xl font-semibold leading-tight text-[#F3F0E7]">
              Pool groceries with neighbours in <em className="italic font-medium text-[#C59A42]">your community.</em>
            </h1>
            <p className="mt-3 text-sm text-[#F3F0E7]/85 leading-relaxed">
              Connect with gated apartments or non-gated streets nearby, unlock store order
              targets together, and share delivery expenses fairly.
            </p>
          </div>

          <div className="mt-8 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C59A42]">
              <Sparkles className="h-3.5 w-3.5" />
              Demo Accounts (Click to Autofill)
            </div>
            <div className="grid gap-2 text-xs">
              <button
                type="button"
                onClick={() => fillDemo("ananya@groupcart.local", "Password@123")}
                className="rounded-xl bg-[#F3F0E7]/12 border border-[#F3F0E7]/20 px-3 py-2 text-left hover:bg-[#F3F0E7]/20 transition font-semibold text-[#F3F0E7]"
              >
                <div className="font-semibold">Ananya Sharma · Customer (Gated)</div>
                <div className="text-[#E8E4D9] font-normal">ananya@groupcart.local / Password@123</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("priya.m@groupcart.local", "Password@123")}
                className="rounded-xl bg-[#74302A] border border-[#F3F0E7]/15 px-3 py-2 text-left hover:brightness-110 transition font-semibold text-[#F3F0E7]"
              >
                <div className="font-semibold">Priya Menon · Customer (Non-Gated)</div>
                <div className="text-[#E8E4D9] font-normal">priya.m@groupcart.local / Password@123</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("admin@groupcart.local", "Admin@123")}
                className="rounded-xl bg-[#11110F] border border-[#C59A42]/50 px-3 py-2 text-left hover:brightness-110 transition font-semibold text-[#F3F0E7]"
              >
                <div className="font-semibold">Meera Krishnan · Platform Admin</div>
                <div className="text-[#E8E4D9] font-normal">admin@groupcart.local / Admin@123</div>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 gc-card p-6 sm:p-8">
          <div className="flex gap-2 rounded-xl bg-[var(--gc-ivory)] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                mode === "login" ? "bg-white text-[var(--gc-ink)] shadow-sm" : "text-[var(--gc-primary)]"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                mode === "register" ? "bg-white text-[var(--gc-ink)] shadow-sm" : "text-[var(--gc-primary)]"
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && <div className="mt-4 gc-alert-error">{error}</div>}

          {mode === "login" ? (
            <form onSubmit={(e) => void handleLogin(e)} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--gc-ink)]">Email address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="gc-input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--gc-ink)]">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="gc-input pl-10"
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className="gc-btn-primary w-full py-3">
                {loading ? "Signing in..." : "Sign In to GroupCart"}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleRegister(e)} className="mt-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Full Name</label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="gc-input pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Mobile Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91-98450-12345"
                      className="gc-input pl-10"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="aarav@example.com"
                    className="gc-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Password (min 8 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create password"
                    className="gc-input"
                  />
                </div>
              </div>

              {/* Community Type Selector */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--gc-ink)]">Community Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCommunityTypeChange("GATED")}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      communityType === "GATED"
                        ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] text-[var(--gc-primary)]"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                    Gated Community
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCommunityTypeChange("NON_GATED")}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      communityType === "NON_GATED"
                        ? "border-[var(--gc-primary)] bg-[var(--gc-ivory)] text-[var(--gc-primary)]"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Home className="h-4 w-4" />
                    Non-Gated Community
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Neighbourhood</label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-[var(--gc-primary)]" />
                  <select
                    value={communityId ?? ""}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setCommunityId(id);
                      const c = communities.find((item) => item.id === id);
                      if (c) {
                        setCommunityNameInput(c.name);
                        setPostalCode(c.postalCode);
                      }
                    }}
                    className="gc-input pl-10"
                  >
                    {communities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.communityType === "GATED" ? "Gated" : "Non-Gated"} · {c.zoneName})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {communityType === "GATED" ? (
                <div className="rounded-xl border border-[var(--gc-ivory)] bg-[var(--gc-bg)] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-[var(--gc-primary)]">Gated Community Details</div>
                  <input
                    type="text"
                    required
                    value={communityNameInput}
                    onChange={(e) => setCommunityNameInput(e.target.value)}
                    placeholder="Community name (e.g. Greenwood Residency)"
                    className="gc-input text-xs"
                  />
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      value={apartmentOrHouse}
                      onChange={(e) => setApartmentOrHouse(e.target.value)}
                      placeholder="Apartment / Block #"
                      className="gc-input text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={flatNumber}
                      onChange={(e) => setFlatNumber(e.target.value)}
                      placeholder="Flat number (e.g. A-402)"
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
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--gc-ivory)] bg-[var(--gc-bg)] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-[var(--gc-primary)]">Non-Gated Neighbourhood Details</div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      placeholder="Locality (e.g. HAL 2nd Stage)"
                      className="gc-input text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={streetLine1}
                      onChange={(e) => setStreetLine1(e.target.value)}
                      placeholder="Street (e.g. 12th Main Road)"
                      className="gc-input text-xs"
                    />
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={apartmentOrHouse}
                      onChange={(e) => setApartmentOrHouse(e.target.value)}
                      placeholder="House / Building Address"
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
                </div>
              )}

              <button type="submit" disabled={loading} className="gc-btn-primary w-full py-3">
                {loading ? "Creating account..." : "Create Account & Go to Dashboard"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
