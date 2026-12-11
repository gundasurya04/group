export type Role = "CUSTOMER" | "SHOP_OWNER" | "ADMIN";
export type CommunityType = "GATED" | "NON_GATED";
export type DeliveryMethod = "COMMON_PICKUP" | "DOORSTEP";
export type DeliveryAllocationMethod = "EQUAL" | "PROPORTIONAL" | "ADMIN_CONFIGURED";
export type PickupHubCategory =
  | "CLUBHOUSE"
  | "SECURITY_RECEPTION"
  | "DESIGNATED_COLLECTION_AREA"
  | "LOCAL_PICKUP_LOCATION"
  | "PARTICIPATING_STORE"
  | "APPROVED_COLLECTION_POINT";

export type GroupOrderStatus =
  | "OPEN"
  | "FULL"
  | "PENDING_CONFIRMATION"
  | "CONFIRMED"
  | "SUBMITTED"
  | "COMPLETED"
  | "CANCELLED";

export type GroupMemberStatus = "JOINED" | "CHECKED_OUT" | "LEFT";

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "SUBMITTED_TO_STORE"
  | "ACCEPTED"
  | "PACKING"
  | "DISPATCHED"
  | "READY_FOR_PICKUP"
  | "OUT_FOR_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentMethod = "SIMULATED_CARD" | "SIMULATED_UPI" | "SIMULATED_WALLET";
export type PaymentStatus = "PENDING" | "AUTHORIZED" | "PAID" | "FAILED" | "REFUNDED";

export type DeliveryStatus =
  | "SCHEDULED"
  | "PACKING"
  | "DISPATCHED"
  | "AT_PICKUP_POINT"
  | "OUT_FOR_DOORSTEP"
  | "COMPLETED"
  | "CANCELLED";

export interface Community {
  id: number;
  code: string;
  name: string;
  communityType: CommunityType;
  city: string;
  postalCode: string;
  zoneName: string;
  centerLatitude: number;
  centerLongitude: number;
  active: boolean;
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  primaryCommunity: Community | null;
  deliveryPreference: DeliveryMethod;
  notificationsEnabled: boolean;
  enabled: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: User;
}

export interface Address {
  id: number;
  communityId: number;
  communityName: string;
  communityType: CommunityType;
  zoneName: string;
  label: string;
  communityNameInput?: string | null;
  streetLine1: string;
  streetLine2?: string | null;
  apartmentOrHouse: string;
  flatNumber?: string | null;
  locality?: string | null;
  landmark?: string | null;
  postalCode: string;
  isDefault: boolean;
}

export interface Store {
  id: number;
  code: string;
  name: string;
  description: string;
  communityId: number;
  communityName: string;
  zoneName: string;
  addressText: string;
  minimumOrderValue: number;
  baseDeliveryFee: number;
  doorstepSurcharge: number;
  taxRatePercent: number;
  defaultAllocationMethod: DeliveryAllocationMethod;
  adminConfiguredDeliveryShare?: number | null;
  maxGroupMembersDefault: number;
  openingHours: string;
  active: boolean;
}

export interface PickupPoint {
  id: number;
  communityId: number;
  communityName: string;
  communityType: CommunityType;
  zoneName: string;
  hubCategory: PickupHubCategory;
  name: string;
  landmark: string;
  addressText: string;
  instructions: string;
  maxDailyCapacity: number;
  active: boolean;
}

export interface Product {
  id: number;
  storeId: number;
  storeName: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  unitLabel: string;
  price: number;
  mrp: number;
  stockQuantity: number;
  imageUrl?: string | null;
  badge?: string | null;
  active: boolean;
}

export interface CartItem {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  unitLabel: string;
  currentUnitPrice: number;
  quantity: number;
  stockQuantity: number;
  lineTotal: number;
  badge?: string | null;
}

export interface Cart {
  id: number;
  storeId: number | null;
  storeName: string | null;
  storeMinimumOrderValue: number | null;
  storeBaseDeliveryFee: number | null;
  storeDoorstepSurcharge: number | null;
  totalItemCount: number;
  subtotal: number;
  items: CartItem[];
  updatedAt: string;
}

export interface GroupMember {
  id: number;
  userId: number;
  displayName: string;
  communityLabel: string;
  cartSubtotalSnapshot: number;
  deliveryFeeShare: number;
  status: GroupMemberStatus;
  currentUser: boolean;
  joinedAt: string;
}

export interface GroupOrder {
  id: number;
  groupCode: string;
  title: string;
  communityId: number;
  communityName: string;
  communityType: CommunityType;
  zoneName: string;
  storeId: number;
  storeName: string;
  deliveryMethod: DeliveryMethod;
  allocationMethod: DeliveryAllocationMethod;
  adminConfiguredShare?: number | null;
  pickupPointId: number | null;
  pickupPointName: string | null;
  pickupPointAddress: string | null;
  pickupPointInstructions?: string | null;
  creatorId: number;
  creatorDisplayName: string;
  status: GroupOrderStatus;
  minOrderValue: number;
  baseDeliveryFee: number;
  doorstepSurcharge: number;
  taxRatePercent: number;
  currentSubtotal: number;
  remainingToMinOrder: number;
  progressPercentage: number;
  thresholdMet: boolean;
  estimatedSharePerMember: number;
  estimatedDeliverySavingsPerMember: number;
  memberCount: number;
  maxMembers: number;
  closingTime: string;
  joinedByCurrentUser: boolean;
  checkedOutByCurrentUser: boolean;
  members: GroupMember[];
  createdAt: string;
  updatedAt: string;
}

export interface GroupMatchResult {
  matchedExistingGroup: boolean;
  createdNewGroup: boolean;
  matchStrategy: string;
  explanation: string;
  evaluatedCandidateCount: number;
  matchedCriteria: string[];
  groupOrder: GroupOrder | null;
}

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  unitLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Payment {
  id: number;
  transactionRef: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  simulated: boolean;
  simulationNote: string;
  paidAt: string | null;
  createdAt: string;
}

export interface PaymentAdminItem {
  paymentId: number;
  orderId: number;
  orderNumber: string;
  customerName: string;
  groupCode: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  transactionRef: string;
  simulated: boolean;
  paidAt: string | null;
  createdAt: string;
}

export interface Delivery {
  id: number;
  orderId: number;
  groupOrderId: number;
  groupCode: string;
  deliveryMethod: DeliveryMethod;
  pickupPointId: number | null;
  pickupPointName: string | null;
  pickupPointAddress: string | null;
  addressId: number | null;
  addressSummary: string | null;
  trackingCode: string;
  courierName: string;
  status: DeliveryStatus;
  estimatedWindow: string;
  simulated: boolean;
  simulationNote: string;
  updatedAt: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  groupOrderId: number;
  groupCode: string;
  groupTitle: string;
  groupStatus: string;
  userId: number;
  customerName: string;
  storeId: number;
  storeName: string;
  deliveryMethod: DeliveryMethod;
  pickupPointId: number | null;
  pickupPointName: string | null;
  addressId: number | null;
  addressSummary: string | null;
  itemsSubtotal: number;
  deliveryFeeShare: number;
  doorstepCharge: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  items: OrderItem[];
  payment: Payment | null;
  delivery: Delivery | null;
  placedAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: number;
  groupOrderId: number | null;
  orderId: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface GroupChatMessage {
  id: number;
  groupOrderId: number;
  senderId: number | null;
  senderDisplayName: string;
  senderRole: string;
  messageType: "TEXT" | "PRODUCT_SHARE" | "SYSTEM" | "ANNOUNCEMENT";
  content: string;
  productId: number | null;
  productSnapshot: {
    id: number;
    name: string;
    price: number;
    unitLabel: string;
    imageUrl?: string | null;
    storeName: string;
  } | null;
  createdAt: string;
}

export interface AdminOverview {
  totalUsers: number;
  totalCommunities: number;
  totalStores: number;
  totalProducts: number;
  activeGroups: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalGroupOrderValue: number;
  totalGrossMerchandiseValue: number;
  estimatedNeighbourDeliverySavings: number;
  averageGroupSize: number;
  groupParticipationRatePercent: number;
}
