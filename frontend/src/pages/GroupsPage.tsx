import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Plus, Sparkles, Users, X } from "lucide-react";
import { catalogApi, communityApi, groupApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLocationContext } from "../context/LocationContext";
import { GroupCard } from "../components/GroupCard";
import type {
  Community,
  DeliveryAllocationMethod,
  DeliveryMethod,
  GroupMatchResult,
  GroupOrder,
  PickupPoint,
  Store,
} from "../types";

export function GroupsPage() {
  const { user } = useAuth();
  const { selectedCommunityId } = useLocationContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [communities, setCommunities] = useState<Community[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [groups, setGroups] = useState<GroupOrder[]>([]);
  const [myGroups, setMyGroups] = useState<GroupOrder[]>([]);

  // Filter states
  const [filterCommunityId, setFilterCommunityId] = useState<number | undefined>(() => {
    const raw = searchParams.get("communityId");
    return raw ? Number(raw) : undefined;
  });
  const [filterStoreId, setFilterStoreId] = useState<number | undefined>(undefined);
  const [filterMethod, setFilterMethod] = useState<DeliveryMethod | "">("");

  // Option A: Find Nearby Group matcher states
  const [matchStoreId, setMatchStoreId] = useState<number>(1);
  const [matchCommunityId, setMatchCommunityId] = useState<number>(1);
  const [matchMethod, setMatchMethod] = useState<DeliveryMethod>("COMMON_PICKUP");
  const [matchPickupId, setMatchPickupId] = useState<number | undefined>(undefined);
  const [matchResult, setMatchResult] = useState<GroupMatchResult | null>(null);
  const [matching, setMatching] = useState(false);

  // Create Group Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newStoreId, setNewStoreId] = useState<number>(1);
  const [newCommunityId, setNewCommunityId] = useState<number>(1);
  const [newMethod, setNewMethod] = useState<DeliveryMethod>("COMMON_PICKUP");
  const [newAlloc, setNewAlloc] = useState<DeliveryAllocationMethod>("EQUAL");
  const [newPickupId, setNewPickupId] = useState<number | undefined>(undefined);
  const [newMaxMembers, setNewMaxMembers] = useState<number>(6);
  const [newClosingHours, setNewClosingHours] = useState<number>(4);
  const [creating, setCreating] = useState(false);

  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [commList, storeList, ppList, groupList] = await Promise.all([
        communityApi.list(),
        catalogApi.stores(),
        communityApi.pickupPoints(),
        groupApi.list({
          communityId: filterCommunityId,
          storeId: filterStoreId,
          deliveryMethod: filterMethod || undefined,
          activeOnly: true,
        }),
      ]);
      setCommunities(commList);
      setStores(storeList);
      setPickupPoints(ppList);
      setGroups(groupList);

      if (storeList.length > 0 && !storeList.some((s) => s.id === matchStoreId)) {
        setMatchStoreId(storeList[0].id);
        setNewStoreId(storeList[0].id);
      }
      const preferredComm = selectedCommunityId ?? user?.primaryCommunity?.id ?? commList[0]?.id;
      if (preferredComm) {
        setMatchCommunityId(preferredComm);
        setNewCommunityId(preferredComm);
      }

      if (user) {
        const mine = await groupApi.myGroups();
        setMyGroups(mine);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    void loadAll();
  }, [filterCommunityId, filterStoreId, filterMethod, user, selectedCommunityId]);

  useEffect(() => {
    const matchingPPs = pickupPoints.filter((p) => p.communityId === matchCommunityId);
    if (matchingPPs.length > 0) setMatchPickupId(matchingPPs[0].id);
    else if (pickupPoints.length > 0) setMatchPickupId(pickupPoints[0].id);
  }, [matchCommunityId, pickupPoints]);

  useEffect(() => {
    const newPPs = pickupPoints.filter((p) => p.communityId === newCommunityId);
    if (newPPs.length > 0) setNewPickupId(newPPs[0].id);
    else if (pickupPoints.length > 0) setNewPickupId(pickupPoints[0].id);
  }, [newCommunityId, pickupPoints]);

  const handlePreviewMatch = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setError(null);
    setMatching(true);
    try {
      const res = await groupApi.previewMatch({
        storeId: matchStoreId,
        communityId: matchCommunityId,
        deliveryMethod: matchMethod,
        pickupPointId: matchMethod === "COMMON_PICKUP" ? matchPickupId : undefined,
      });
      setMatchResult(res);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setMatching(false);
    }
  };

  const handleFindNearbyGroup = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setError(null);
    setMatching(true);
    try {
      const res = await groupApi.autoMatch({
        storeId: matchStoreId,
        communityId: matchCommunityId,
        deliveryMethod: matchMethod,
        pickupPointId: matchMethod === "COMMON_PICKUP" ? matchPickupId : undefined,
        createIfNoMatch: true,
      });
      setMatchResult(res);
      await loadAll();
      if (res.groupOrder) {
        navigate(`/groups/${res.groupOrder.id}`);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setMatching(false);
    }
  };

  const handleJoin = async (groupId: number) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    setJoiningId(groupId);
    setError(null);
    try {
      await groupApi.join(groupId);
      navigate(`/groups/${groupId}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setJoiningId(null);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/auth");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const created = await groupApi.create({
        title: newTitle.trim() || undefined,
        storeId: newStoreId,
        communityId: newCommunityId,
        deliveryMethod: newMethod,
        allocationMethod: newAlloc,
        pickupPointId: newMethod === "COMMON_PICKUP" ? newPickupId : undefined,
        maxMembers: newMaxMembers,
        closingInHours: newClosingHours,
      });
      setCreateOpen(false);
      navigate(`/groups/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[var(--gc-ink)]">
            Group Orders &amp; <em className="italic font-medium text-[var(--gc-primary)]">Smart Matching</em>
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Use Option A (Find Nearby Group) for automatic matching or Option B to browse and join open pools.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? setCreateOpen(true) : navigate("/auth"))}
          className="gc-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Create Group Order
        </button>
      </div>

      {error && <div className="gc-alert-error">{error}</div>}

      {/* Option A: Automatic Group Ordering */}
      <section className="gc-card p-6 bg-[var(--gc-surface)] border-[var(--gc-primary)]">
        <div className="flex items-center gap-2 text-[var(--gc-primary)] font-semibold text-sm">
          <Sparkles className="h-4 w-4 text-[var(--gc-primary)]" />
          <span className="font-display text-lg text-[var(--gc-ink)]">
            Option A · <em className="italic font-medium text-[var(--gc-primary)]">Automatic Group Ordering</em>
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Checks your delivery zone, participating store, delivery mode, pickup point, open capacity, and closing time—prioritizing pools closest to their ₹ minimum target.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Neighbourhood</label>
            <select
              value={matchCommunityId}
              onChange={(e) => setMatchCommunityId(Number(e.target.value))}
              className="gc-input text-xs"
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.zoneName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Participating Store</label>
            <select
              value={matchStoreId}
              onChange={(e) => setMatchStoreId(Number(e.target.value))}
              className="gc-input text-xs"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Delivery Method</label>
            <select
              value={matchMethod}
              onChange={(e) => setMatchMethod(e.target.value as DeliveryMethod)}
              className="gc-input text-xs"
            >
              <option value="COMMON_PICKUP">Common Pickup Point</option>
              <option value="DOORSTEP">Individual Doorstep Delivery</option>
            </select>
          </div>
          {matchMethod === "COMMON_PICKUP" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Common Pickup Hub</label>
              <select
                value={matchPickupId ?? ""}
                onChange={(e) => setMatchPickupId(Number(e.target.value))}
                className="gc-input text-xs"
              >
                {pickupPoints.map((pp) => (
                  <option key={pp.id} value={pp.id}>
                    {pp.name} ({pp.communityName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handlePreviewMatch()}
            disabled={matching}
            className="gc-btn-secondary text-xs"
          >
            Preview Compatible Group
          </button>
          <button
            type="button"
            onClick={() => void handleFindNearbyGroup()}
            disabled={matching}
            className="gc-btn-primary text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {matching ? "Finding Nearby Group..." : "Find Nearby Group"}
          </button>
        </div>

        {matchResult && (
          <div className="mt-4 rounded-xl border border-[var(--gc-primary)] bg-white p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--gc-primary)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--gc-primary)]" />
                {matchResult.matchStrategy.replace(/_/g, " ")}
              </div>
              <span className="text-xs text-slate-500">
                Evaluated {matchResult.evaluatedCandidateCount} compatible candidate(s)
              </span>
            </div>
            <p className="text-xs text-slate-700">{matchResult.explanation}</p>
            {matchResult.matchedCriteria.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {matchResult.matchedCriteria.map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-[var(--gc-ivory)] border border-[var(--gc-primary)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--gc-primary)]"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* My Active Groups */}
      {user && myGroups.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--gc-primary)]" />
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--gc-ink)]">
              Your Joined &amp; <em className="italic font-medium text-[var(--gc-primary)]">Past Groups</em>
            </h2>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {myGroups.map((g) => (
              <GroupCard key={g.id} group={g} />
            ))}
          </div>
        </section>
      )}

      {/* Option B: Join Existing Group */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--gc-ink)]">
            Option B · <em className="italic font-medium text-[var(--gc-primary)]">Available Open Groups</em>
          </h2>

          <div className="flex flex-wrap gap-2">
            <select
              value={filterCommunityId ?? ""}
              onChange={(e) => setFilterCommunityId(e.target.value ? Number(e.target.value) : undefined)}
              className="gc-input w-auto text-xs py-2"
            >
              <option value="">All Communities</option>
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterStoreId ?? ""}
              onChange={(e) => setFilterStoreId(e.target.value ? Number(e.target.value) : undefined)}
              className="gc-input w-auto text-xs py-2"
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value as DeliveryMethod | "")}
              className="gc-input w-auto text-xs py-2"
            >
              <option value="">All Delivery Modes</option>
              <option value="COMMON_PICKUP">Common Pickup</option>
              <option value="DOORSTEP">Doorstep Delivery</option>
            </select>
          </div>
        </div>

        {groups.length === 0 ? (
          <div className="gc-card p-10 text-center text-sm text-slate-500">
            No open groups match your filter. Click <strong>Create Group Order</strong> or{" "}
            <strong>Find Nearby Group</strong>!
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <GroupCard
                key={g.id}
                group={g}
                onJoin={(id) => void handleJoin(id)}
                joining={joiningId === g.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* Create Group Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[var(--gc-ink)]">
                Create <em className="italic font-medium text-[var(--gc-primary)]">Group Order</em>
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateGroup(e)} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Group Name (Optional)</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Greenwood Evening Dairy & Veggies"
                  className="gc-input"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Community</label>
                  <select
                    value={newCommunityId}
                    onChange={(e) => setNewCommunityId(Number(e.target.value))}
                    className="gc-input"
                  >
                    {communities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Store</label>
                  <select
                    value={newStoreId}
                    onChange={(e) => setNewStoreId(Number(e.target.value))}
                    className="gc-input"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Delivery Option</label>
                  <select
                    value={newMethod}
                    onChange={(e) => setNewMethod(e.target.value as DeliveryMethod)}
                    className="gc-input"
                  >
                    <option value="COMMON_PICKUP">Common Pickup Point</option>
                    <option value="DOORSTEP">Individual Doorstep Delivery</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Cost Sharing Mode</label>
                  <select
                    value={newAlloc}
                    onChange={(e) => setNewAlloc(e.target.value as DeliveryAllocationMethod)}
                    className="gc-input"
                  >
                    <option value="EQUAL">Equal Sharing</option>
                    <option value="PROPORTIONAL">Proportional to Basket</option>
                  </select>
                </div>
              </div>

              {newMethod === "COMMON_PICKUP" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Common Pickup Hub</label>
                  <select
                    value={newPickupId ?? ""}
                    onChange={(e) => setNewPickupId(Number(e.target.value))}
                    className="gc-input"
                  >
                    {pickupPoints.map((pp) => (
                      <option key={pp.id} value={pp.id}>
                        {pp.name} ({pp.communityName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Max Members</label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={newMaxMembers}
                    onChange={(e) => setNewMaxMembers(Number(e.target.value))}
                    className="gc-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--gc-ink)]">Closing Window (Hours)</label>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={newClosingHours}
                    onChange={(e) => setNewClosingHours(Number(e.target.value))}
                    className="gc-input"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="gc-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="gc-btn-primary">
                  {creating ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
