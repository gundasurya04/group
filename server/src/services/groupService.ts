import type { PoolClient } from "pg";
import { pool, withTransaction } from "../db/pool.js";
import type { AuthUser } from "../middleware/auth.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../utils/errors.js";
import { maskDisplayName, num, randomToken, round2 } from "../utils/formatters.js";
import { getCartDto } from "./cartService.js";
import { postGroupMessage } from "./chatService.js";
import { mapGroupMember } from "./dtoMapper.js";
import { recalculateGroupTotalsAndShares } from "./groupPricing.js";
import { createNotification, getSocketServer } from "./notificationService.js";

export async function hydrateGroupOrder(
  db: PoolClient | typeof pool,
  groupId: number,
  currentUserId: number | null,
  isAdmin = false
) {
  const { rows: gRows } = await db.query(
    `SELECT g.*, c.name AS community_name, c.community_type, c.zone_name,
            s.name AS store_name, s.doorstep_surcharge, s.tax_rate_percent,
            pp.name AS pickup_point_name, pp.address_text AS pickup_point_address, pp.instructions AS pickup_point_instructions,
            u.full_name AS creator_name
     FROM group_orders g
     JOIN communities c ON g.community_id = c.id
     JOIN stores s ON g.store_id = s.id
     JOIN users u ON g.creator_id = u.id
     LEFT JOIN pickup_points pp ON g.pickup_point_id = pp.id
     WHERE g.id = $1`,
    [groupId]
  );
  const g = gRows[0];
  if (!g) throw new NotFoundError("Group order not found.");

  const { rows: memberRows } = await db.query(
    `SELECT gm.*, u.full_name, c.name AS community_name
     FROM group_members gm
     JOIN users u ON gm.user_id = u.id
     LEFT JOIN communities c ON u.primary_community_id = c.id
     WHERE gm.group_order_id = $1 AND gm.status IN ('JOINED', 'CHECKED_OUT')
     ORDER BY gm.joined_at ASC`,
    [groupId]
  );

  const minTarget = round2(num(g.min_order_value));
  const currentSubtotal = round2(num(g.current_subtotal));
  const remaining = round2(Math.max(0, minTarget - currentSubtotal));
  const progressPct =
    minTarget > 0 ? Math.min(100, Math.floor((currentSubtotal * 100) / minTarget)) : 0;
  const thresholdMet = currentSubtotal >= minTarget;

  const baseDelivery = round2(num(g.base_delivery_fee));
  const divisor = Math.max(1, Number(g.member_count));
  let estShare = round2(baseDelivery / divisor);
  let joinedByCurrentUser = false;
  let checkedOutByCurrentUser = false;

  if (currentUserId !== null) {
    for (const m of memberRows) {
      if (Number(m.user_id) === currentUserId) {
        joinedByCurrentUser = true;
        estShare = round2(num(m.delivery_fee_share));
        if (m.status === "CHECKED_OUT") checkedOutByCurrentUser = true;
      }
    }
  }

  const estSavings = round2(Math.max(0, baseDelivery - estShare));
  const creatorIsSelf = currentUserId !== null && Number(g.creator_id) === currentUserId;
  const surcharge =
    g.delivery_method === "DOORSTEP" ? round2(num(g.doorstep_surcharge)) : 0;

  return {
    id: Number(g.id),
    groupCode: g.group_code,
    title: g.title,
    communityId: Number(g.community_id),
    communityName: g.community_name,
    communityType: g.community_type,
    zoneName: g.zone_name,
    storeId: Number(g.store_id),
    storeName: g.store_name,
    deliveryMethod: g.delivery_method,
    allocationMethod: g.allocation_method,
    adminConfiguredShare:
      g.admin_configured_share !== null && g.admin_configured_share !== undefined
        ? round2(num(g.admin_configured_share))
        : null,
    pickupPointId: g.pickup_point_id ? Number(g.pickup_point_id) : null,
    pickupPointName: g.pickup_point_name ?? null,
    pickupPointAddress: g.pickup_point_address ?? null,
    pickupPointInstructions: g.pickup_point_instructions ?? null,
    creatorId: Number(g.creator_id),
    creatorDisplayName: maskDisplayName(g.creator_name, creatorIsSelf || isAdmin),
    status: g.status,
    minOrderValue: minTarget,
    baseDeliveryFee: baseDelivery,
    doorstepSurcharge: surcharge,
    taxRatePercent: round2(num(g.tax_rate_percent)),
    currentSubtotal,
    remainingToMinOrder: remaining,
    progressPercentage: progressPct,
    thresholdMet,
    estimatedSharePerMember: estShare,
    estimatedDeliverySavingsPerMember: estSavings,
    memberCount: Number(g.member_count),
    maxMembers: Number(g.max_members),
    closingTime: new Date(g.closing_time).toISOString(),
    joinedByCurrentUser,
    checkedOutByCurrentUser,
    members: memberRows.map((m) => mapGroupMember(m, currentUserId, isAdmin)),
    createdAt: new Date(g.created_at).toISOString(),
    updatedAt: new Date(g.updated_at).toISOString(),
  };
}

export async function emitGroupUpdateSocket(groupId: number): Promise<void> {
  const io = getSocketServer();
  if (!io) return;
  try {
    const publicDto = await hydrateGroupOrder(pool, groupId, null, false);
    io.to(`group:${groupId}`).emit("group:updated", publicDto);
  } catch {
    // ignore
  }
}

export async function listGroups(
  filters: {
    communityId?: number;
    storeId?: number;
    deliveryMethod?: string;
    activeOnly?: boolean;
  },
  currentUserId: number | null,
  isAdmin = false
) {
  const params: unknown[] = [];
  const clauses: string[] = [];

  if (filters.communityId) {
    params.push(filters.communityId);
    clauses.push(`g.community_id = $${params.length}`);
  }
  if (filters.storeId) {
    params.push(filters.storeId);
    clauses.push(`g.store_id = $${params.length}`);
  }
  if (filters.deliveryMethod) {
    params.push(filters.deliveryMethod);
    clauses.push(`g.delivery_method = $${params.length}`);
  }
  if (filters.activeOnly) {
    clauses.push(`g.status IN ('OPEN', 'PENDING_CONFIRMATION', 'CONFIRMED')`);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await pool.query(
    `SELECT g.id FROM group_orders g ${whereSql} ORDER BY g.created_at DESC`,
    params
  );

  return Promise.all(
    rows.map((r) => hydrateGroupOrder(pool, Number(r.id), currentUserId, isAdmin))
  );
}

export async function listMyGroups(userId: number, isAdmin = false) {
  const { rows } = await pool.query(
    `SELECT DISTINCT g.id, g.created_at
     FROM group_orders g
     JOIN group_members gm ON gm.group_order_id = g.id
     WHERE gm.user_id = $1 AND gm.status IN ('JOINED', 'CHECKED_OUT')
     ORDER BY g.created_at DESC`,
    [userId]
  );
  return Promise.all(rows.map((r) => hydrateGroupOrder(pool, Number(r.id), userId, isAdmin)));
}

export async function createGroup(
  user: AuthUser,
  req: {
    title?: string;
    storeId: number;
    communityId?: number;
    deliveryMethod: "COMMON_PICKUP" | "DOORSTEP";
    allocationMethod?: "EQUAL" | "PROPORTIONAL" | "ADMIN_CONFIGURED";
    pickupPointId?: number;
    addressId?: number;
    maxMembers?: number;
    closingInHours?: number;
  }
) {
  const groupId = await withTransaction(async (client) => {
    const communityId = req.communityId ?? user.primaryCommunityId;
    if (!communityId) throw new BadRequestError("Choose a neighbourhood community first.");

    const { rows: storeRows } = await client.query(
      `SELECT * FROM stores WHERE id = $1 AND active = TRUE`,
      [req.storeId]
    );
    const store = storeRows[0];
    if (!store) throw new NotFoundError("Store not found or inactive.");

    if (req.deliveryMethod === "COMMON_PICKUP") {
      if (req.pickupPointId) {
        const { rows: ppRows } = await client.query(
          `SELECT id FROM pickup_points WHERE id = $1 AND active = TRUE`,
          [req.pickupPointId]
        );
        if (ppRows.length === 0) throw new NotFoundError("Pickup point not found.");
      }
    }

    const cart = await getCartDto(client, user.id);
    if (cart.storeId !== null && cart.storeId !== req.storeId && cart.items.length > 0) {
      throw new ConflictError(
        `Your cart currently contains items from ${cart.storeName}. Clear your cart or shop from ${store.name} to start a group here.`
      );
    }

    const closingHours = Math.min(24, Math.max(1, req.closingInHours ?? 4));
    const maxMembers = Math.min(20, Math.max(2, req.maxMembers ?? Number(store.max_group_members_default)));
    const allocation = req.allocationMethod ?? store.default_allocation_method ?? "EQUAL";
    const groupCode = randomToken("GRP", 6);
    const title = req.title?.trim() || `${store.name} Neighbourhood Pool`;

    const { rows: inserted } = await client.query(
      `INSERT INTO group_orders
        (group_code, title, community_id, store_id, delivery_method, allocation_method, admin_configured_share,
         pickup_point_id, creator_id, status, min_order_value, base_delivery_fee, current_subtotal, member_count,
         max_members, closing_time, scheduled_delivery_window, version, created_at, updated_at)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'OPEN', $10, $11, 0, 0, $12, NOW() + ($13 || ' hours')::interval,
         'Same-day pooled slot', 0, NOW(), NOW())
       RETURNING id`,
      [
        groupCode,
        title,
        communityId,
        store.id,
        req.deliveryMethod,
        allocation,
        store.admin_configured_delivery_share ?? null,
        req.deliveryMethod === "COMMON_PICKUP" ? req.pickupPointId ?? null : null,
        user.id,
        store.minimum_order_value,
        store.base_delivery_fee,
        maxMembers,
        String(closingHours),
      ]
    );

    const newGroupId = Number(inserted[0].id);
    await client.query(
      `INSERT INTO group_members (group_order_id, user_id, address_id, cart_subtotal_snapshot, delivery_fee_share, status, joined_at)
       VALUES ($1, $2, $3, $4, $5, 'JOINED', NOW())`,
      [newGroupId, user.id, req.addressId ?? null, cart.subtotal, store.base_delivery_fee]
    );

    await recalculateGroupTotalsAndShares(client, newGroupId);

    await postGroupMessage(
      {
        groupOrderId: newGroupId,
        senderId: null,
        senderDisplayName: "GroupCart",
        senderRole: "SYSTEM",
        messageType: "SYSTEM",
        content: `${maskDisplayName(user.fullName, false)} created group ${groupCode}. Invite neighbours to reach ${store.minimum_order_value} INR target.`,
        skipMembershipCheck: true,
      },
      client
    );

    await createNotification(
      {
        userId: user.id,
        groupOrderId: newGroupId,
        type: "GROUP_CREATED",
        title: `Created group ${groupCode}`,
        message: `Share ${groupCode} with neighbours to reach the ₹${num(store.minimum_order_value).toFixed(0)} minimum order target.`,
      },
      client
    );

    return newGroupId;
  });

  await emitGroupUpdateSocket(groupId);
  return hydrateGroupOrder(pool, groupId, user.id, user.role === "ADMIN");
}

async function joinGroupInternal(
  client: PoolClient,
  user: AuthUser,
  groupId: number,
  addressId?: number
) {
  const { rows: gRows } = await client.query(
    `SELECT * FROM group_orders WHERE id = $1 FOR UPDATE`,
    [groupId]
  );
  const g = gRows[0];
  if (!g) throw new NotFoundError("Group order not found.");

  if (["CANCELLED", "SUBMITTED", "COMPLETED"].includes(g.status)) {
    throw new ConflictError(`Group ${g.group_code} is closed (${g.status}).`);
  }
  if (new Date(g.closing_time).getTime() <= Date.now()) {
    throw new ConflictError(`Group ${g.group_code} has passed its closing deadline.`);
  }

  const cart = await getCartDto(client, user.id);
  if (cart.storeId !== null && cart.storeId !== Number(g.store_id) && cart.items.length > 0) {
    throw new ConflictError(
      `Your cart contains items from ${cart.storeName}. Clear your cart before joining a group for another store.`
    );
  }

  const { rows: existing } = await client.query(
    `SELECT * FROM group_members WHERE group_order_id = $1 AND user_id = $2`,
    [groupId, user.id]
  );

  if (existing.length > 0 && existing[0].status === "CHECKED_OUT") {
    throw new ConflictError("You have already checked out in this group.");
  }

  if (existing.length > 0 && existing[0].status === "JOINED") {
    await client.query(
      `UPDATE group_members SET cart_subtotal_snapshot = $1, address_id = COALESCE($2, address_id) WHERE id = $3`,
      [cart.subtotal, addressId ?? null, existing[0].id]
    );
  } else {
    if (Number(g.member_count) >= Number(g.max_members)) {
      throw new ConflictError("This group order has reached maximum capacity.");
    }
    if (existing.length > 0) {
      await client.query(
        `UPDATE group_members SET status = 'JOINED', cart_subtotal_snapshot = $1, address_id = COALESCE($2, address_id), joined_at = NOW() WHERE id = $3`,
        [cart.subtotal, addressId ?? null, existing[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO group_members (group_order_id, user_id, address_id, cart_subtotal_snapshot, delivery_fee_share, status, joined_at)
         VALUES ($1, $2, $3, $4, 0, 'JOINED', NOW())`,
        [groupId, user.id, addressId ?? null, cart.subtotal]
      );
    }

    await postGroupMessage(
      {
        groupOrderId: groupId,
        senderId: null,
        senderDisplayName: "GroupCart",
        senderRole: "SYSTEM",
        messageType: "SYSTEM",
        content: `${maskDisplayName(user.fullName, false)} joined the group pool.`,
        skipMembershipCheck: true,
      },
      client
    );
  }

  await recalculateGroupTotalsAndShares(client, groupId);
}

export async function joinGroup(user: AuthUser, groupId: number, addressId?: number) {
  await withTransaction(async (client) => {
    await joinGroupInternal(client, user, groupId, addressId);
  });
  await emitGroupUpdateSocket(groupId);
  return hydrateGroupOrder(pool, groupId, user.id, user.role === "ADMIN");
}

export async function leaveGroup(user: AuthUser, groupId: number) {
  await withTransaction(async (client) => {
    const { rows: gRows } = await client.query(
      `SELECT * FROM group_orders WHERE id = $1 FOR UPDATE`,
      [groupId]
    );
    const g = gRows[0];
    if (!g) throw new NotFoundError("Group order not found.");

    const { rows: memRows } = await client.query(
      `SELECT * FROM group_members WHERE group_order_id = $1 AND user_id = $2`,
      [groupId, user.id]
    );
    const member = memRows[0];
    if (!member || member.status === "LEFT") {
      throw new BadRequestError("You are not currently active in this group.");
    }
    if (member.status === "CHECKED_OUT") {
      throw new ForbiddenError("You cannot leave a group after placing a checkout order.");
    }

    await client.query(`UPDATE group_members SET status = 'LEFT' WHERE id = $1`, [member.id]);
    await recalculateGroupTotalsAndShares(client, groupId);

    await postGroupMessage(
      {
        groupOrderId: groupId,
        senderId: null,
        senderDisplayName: "GroupCart",
        senderRole: "SYSTEM",
        messageType: "SYSTEM",
        content: `${maskDisplayName(user.fullName, false)} left the group before checkout confirmation.`,
        skipMembershipCheck: true,
      },
      client
    );
  });
  await emitGroupUpdateSocket(groupId);
  return hydrateGroupOrder(pool, groupId, user.id, user.role === "ADMIN");
}

async function findBestCandidate(
  db: PoolClient | typeof pool,
  params: {
    storeId: number;
    communityId: number;
    deliveryMethod: "COMMON_PICKUP" | "DOORSTEP";
    pickupPointId?: number;
  },
  forUpdate = false
) {
  const { rows: commRows } = await db.query(
    `SELECT zone_name FROM communities WHERE id = $1`,
    [params.communityId]
  );
  if (commRows.length === 0) throw new NotFoundError("Community not found.");
  const targetZone = commRows[0].zone_name;

  const lockSql = forUpdate ? "FOR UPDATE OF g" : "";
  const { rows: candidates } = await db.query(
    `SELECT g.*, c.zone_name,
            GREATEST(0, g.min_order_value - g.current_subtotal) AS gap
     FROM group_orders g
     JOIN communities c ON g.community_id = c.id
     WHERE g.store_id = $1
       AND c.zone_name = $2
       AND g.delivery_method = $3
       AND g.status IN ('OPEN', 'PENDING_CONFIRMATION')
       AND g.member_count < g.max_members
       AND g.closing_time > NOW()
       AND ($4::bigint IS NULL OR g.pickup_point_id = $4 OR g.pickup_point_id IS NULL)
     ORDER BY gap ASC, g.closing_time ASC
     ${lockSql}`,
    [
      params.storeId,
      targetZone,
      params.deliveryMethod,
      params.deliveryMethod === "COMMON_PICKUP" ? params.pickupPointId ?? null : null,
    ]
  );

  return { targetZone, candidates };
}

export async function previewGroupMatch(
  user: AuthUser,
  req: {
    storeId: number;
    communityId?: number;
    deliveryMethod: "COMMON_PICKUP" | "DOORSTEP";
    pickupPointId?: number;
  }
) {
  const communityId = req.communityId ?? user.primaryCommunityId ?? 1;
  const { targetZone, candidates } = await findBestCandidate(pool, {
    storeId: req.storeId,
    communityId,
    deliveryMethod: req.deliveryMethod,
    pickupPointId: req.pickupPointId,
  });

  if (candidates.length === 0) {
    return {
      matchedExistingGroup: false,
      createdNewGroup: false,
      matchStrategy: "NEW_GROUP_RECOMMENDED",
      explanation: `No open compatible groups found in ${targetZone} for this store & delivery option. You can start a fresh pool automatically.`,
      evaluatedCandidateCount: 0,
      matchedCriteria: [
        `Delivery zone: ${targetZone}`,
        `Delivery mode: ${req.deliveryMethod}`,
        "Ready to create new group pool",
      ],
      groupOrder: null,
    };
  }

  const best = candidates[0];
  const groupOrder = await hydrateGroupOrder(pool, Number(best.id), user.id, user.role === "ADMIN");
  return {
    matchedExistingGroup: true,
    createdNewGroup: false,
    matchStrategy: "CLOSEST_TO_TARGET",
    explanation: `Matched ${groupOrder.groupCode} in ${targetZone} (closest to minimum order target with earlier closing slot).`,
    evaluatedCandidateCount: candidates.length,
    matchedCriteria: [
      `Same zone (${targetZone})`,
      `Same store (${groupOrder.storeName})`,
      `Compatible delivery (${req.deliveryMethod})`,
      "Active capacity & before closing deadline",
    ],
    groupOrder,
  };
}

export async function autoMatchOrJoinGroup(
  user: AuthUser,
  req: {
    storeId: number;
    communityId?: number;
    deliveryMethod: "COMMON_PICKUP" | "DOORSTEP";
    pickupPointId?: number;
    addressId?: number;
    createIfNoMatch?: boolean;
  }
) {
  const communityId = req.communityId ?? user.primaryCommunityId ?? 1;
  const { targetZone, candidates } = await findBestCandidate(pool, {
    storeId: req.storeId,
    communityId,
    deliveryMethod: req.deliveryMethod,
    pickupPointId: req.pickupPointId,
  });

  if (candidates.length > 0) {
    const matchedId = Number(candidates[0].id);
    const groupOrder = await joinGroup(user, matchedId, req.addressId);
    return {
      matchedExistingGroup: true,
      createdNewGroup: false,
      matchStrategy: "CLOSEST_TO_TARGET",
      explanation: `Joined existing compatible group ${groupOrder.groupCode} in ${targetZone}.`,
      evaluatedCandidateCount: candidates.length,
      matchedCriteria: [
        `Same zone (${targetZone})`,
        `Same store (${groupOrder.storeName})`,
        `Compatible delivery (${req.deliveryMethod})`,
      ],
      groupOrder,
    };
  }

  if (req.createIfNoMatch === false) {
    return previewGroupMatch(user, req);
  }

  const created = await createGroup(user, {
    storeId: req.storeId,
    communityId,
    deliveryMethod: req.deliveryMethod,
    pickupPointId: req.pickupPointId,
    addressId: req.addressId,
  });

  return {
    matchedExistingGroup: false,
    createdNewGroup: true,
    matchStrategy: "CREATED_NEW_POOL",
    explanation: `No compatible active group existed in ${targetZone}, so created new pool ${created.groupCode}.`,
    evaluatedCandidateCount: 0,
    matchedCriteria: [`Zone: ${targetZone}`, `Delivery: ${req.deliveryMethod}`, "New pool opened"],
    groupOrder: created,
  };
}
