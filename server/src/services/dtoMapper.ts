import type { PoolClient, QueryResultRow } from "pg";
import { maskDisplayName, num, round2 } from "../utils/formatters.js";

export function mapCommunity(row: QueryResultRow) {
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    communityType: row.community_type,
    city: row.city,
    postalCode: row.postal_code,
    zoneName: row.zone_name,
    centerLatitude: num(row.center_latitude),
    centerLongitude: num(row.center_longitude),
    active: Boolean(row.active),
  };
}

export function mapStore(row: QueryResultRow) {
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    description: row.description,
    communityId: Number(row.community_id),
    communityName: row.community_name ?? "",
    zoneName: row.zone_name ?? "",
    addressText: row.address_text,
    minimumOrderValue: round2(num(row.minimum_order_value)),
    baseDeliveryFee: round2(num(row.base_delivery_fee)),
    doorstepSurcharge: round2(num(row.doorstep_surcharge)),
    taxRatePercent: round2(num(row.tax_rate_percent)),
    defaultAllocationMethod: row.default_allocation_method,
    adminConfiguredDeliveryShare:
      row.admin_configured_delivery_share !== null &&
      row.admin_configured_delivery_share !== undefined
        ? round2(num(row.admin_configured_delivery_share))
        : null,
    maxGroupMembersDefault: Number(row.max_group_members_default),
    openingHours: row.opening_hours,
    supportsCombinedDelivery: Boolean(row.supports_combined_delivery ?? true),
    estimatedDeliveryMinutes: Number(row.estimated_delivery_minutes ?? 45),
    rating: round2(num(row.rating ?? 4.8)),
    active: Boolean(row.active),
  };
}

export function mapPickupPoint(row: QueryResultRow) {
  return {
    id: Number(row.id),
    communityId: Number(row.community_id),
    communityName: row.community_name ?? "",
    communityType: row.community_type ?? "GATED",
    zoneName: row.zone_name ?? "",
    hubCategory: row.hub_category,
    name: row.name,
    landmark: row.landmark,
    addressText: row.address_text,
    instructions: row.instructions,
    maxDailyCapacity: Number(row.max_daily_capacity),
    active: Boolean(row.active),
  };
}

export function mapProduct(row: QueryResultRow) {
  return {
    id: Number(row.id),
    storeId: Number(row.store_id),
    storeName: row.store_name ?? "",
    sku: row.sku,
    name: row.name,
    category: row.category,
    description: row.description,
    unitLabel: row.unit_label,
    price: round2(num(row.price)),
    mrp: round2(num(row.mrp)),
    stockQuantity: Number(row.stock_quantity),
    imageUrl: row.image_url ?? null,
    badge: row.badge ?? null,
    active: Boolean(row.active),
  };
}

export function mapAddress(row: QueryResultRow) {
  return {
    id: Number(row.id),
    communityId: Number(row.community_id),
    communityName: row.community_name ?? "",
    communityType: row.community_type,
    zoneName: row.zone_name ?? "",
    label: row.label,
    communityNameInput: row.community_name_input ?? null,
    streetLine1: row.street_line1,
    streetLine2: row.street_line2 ?? null,
    apartmentOrHouse: row.apartment_or_house,
    flatNumber: row.flat_number ?? null,
    locality: row.locality ?? null,
    landmark: row.landmark ?? null,
    postalCode: row.postal_code,
    isDefault: Boolean(row.is_default),
  };
}

export async function loadUserProfile(db: PoolClient | { query: Function }, userId: number) {
  const { rows } = await db.query(
    `SELECT u.*, c.id AS c_id, c.code AS c_code, c.name AS c_name, c.community_type AS c_type,
            c.city AS c_city, c.postal_code AS c_postal, c.zone_name AS c_zone,
            c.center_latitude AS c_lat, c.center_longitude AS c_lon, c.active AS c_active
     FROM users u
     LEFT JOIN communities c ON u.primary_community_id = c.id
     WHERE u.id = $1`,
    [userId]
  );
  const u = rows[0];
  if (!u) return null;
  const primaryCommunity = u.c_id
    ? {
        id: Number(u.c_id),
        code: u.c_code,
        name: u.c_name,
        communityType: u.c_type,
        city: u.c_city,
        postalCode: u.c_postal,
        zoneName: u.c_zone,
        centerLatitude: num(u.c_lat),
        centerLongitude: num(u.c_lon),
        active: Boolean(u.c_active),
      }
    : null;
  return {
    id: Number(u.id),
    fullName: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    villageTown: u.village_town ?? null,
    colonyArea: u.colony_area ?? null,
    profilePhotoUrl: u.profile_photo_url ?? null,
    primaryCommunity,
    deliveryPreference: u.delivery_preference,
    notificationsEnabled: Boolean(u.notifications_enabled),
    enabled: Boolean(u.enabled),
  };
}

export function mapGroupMember(row: QueryResultRow, currentUserId: number | null, isAdmin = false) {
  const userId = Number(row.user_id);
  const isSelf = currentUserId !== null && userId === currentUserId;
  return {
    id: Number(row.id),
    userId,
    displayName: maskDisplayName(row.full_name, isSelf || isAdmin),
    communityLabel: row.community_name ?? "",
    cartSubtotalSnapshot: round2(num(row.cart_subtotal_snapshot)),
    deliveryFeeShare: round2(num(row.delivery_fee_share)),
    status: row.status,
    currentUser: isSelf,
    joinedAt: new Date(row.joined_at).toISOString(),
  };
}
