import { apiClient } from "./client";
import type {
  Address,
  AdminOverview,
  AuthResponse,
  Cart,
  Community,
  CommunityType,
  Delivery,
  DeliveryAllocationMethod,
  DeliveryMethod,
  DeliveryStatus,
  GroupChatMessage,
  GroupMatchResult,
  GroupOrder,
  GroupOrderStatus,
  NotificationItem,
  Order,
  OrderStatus,
  Payment,
  PaymentAdminItem,
  PaymentMethod,
  PickupHubCategory,
  PickupPoint,
  Product,
  Store,
  User,
} from "../types";

export const authApi = {
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    communityId?: number;
    communityType?: CommunityType;
    communityNameInput?: string;
    addressLabel?: string;
    streetLine1?: string;
    apartmentOrHouse?: string;
    flatNumber?: string;
    locality?: string;
    postalCode?: string;
  }) => apiClient.post<AuthResponse>("/auth/register", payload).then((r) => r.data),

  login: (payload: { email: string; password: string }) =>
    apiClient.post<AuthResponse>("/auth/login", payload).then((r) => r.data),

  me: () => apiClient.get<User>("/users/me").then((r) => r.data),

  updateProfile: (payload: {
    fullName: string;
    phone: string;
    primaryCommunityId?: number | null;
    deliveryPreference?: DeliveryMethod;
    notificationsEnabled?: boolean;
  }) => apiClient.put<User>("/users/me", payload).then((r) => r.data),
};

export const communityApi = {
  list: () => apiClient.get<Community[]>("/communities").then((r) => r.data),
  pickupPoints: (communityId?: number) =>
    apiClient
      .get<PickupPoint[]>("/pickup-points", { params: communityId ? { communityId } : {} })
      .then((r) => r.data),
};

export const addressApi = {
  list: () => apiClient.get<Address[]>("/addresses").then((r) => r.data),
  create: (payload: {
    communityId: number;
    communityType?: CommunityType;
    label: string;
    communityNameInput?: string;
    streetLine1: string;
    streetLine2?: string;
    apartmentOrHouse: string;
    flatNumber?: string;
    locality?: string;
    landmark?: string;
    postalCode: string;
    isDefault?: boolean;
  }) => apiClient.post<Address>("/addresses", payload).then((r) => r.data),
  setDefault: (id: number) => apiClient.patch<Address>(`/addresses/${id}/default`).then((r) => r.data),
  remove: (id: number) => apiClient.delete(`/addresses/${id}`),
};

export const catalogApi = {
  stores: () => apiClient.get<Store[]>("/stores").then((r) => r.data),
  categories: () => apiClient.get<string[]>("/products/categories").then((r) => r.data),
  products: (params?: { storeId?: number; category?: string; q?: string }) =>
    apiClient.get<Product[]>("/products", { params }).then((r) => r.data),
};

export const cartApi = {
  get: () => apiClient.get<Cart>("/cart").then((r) => r.data),
  addItem: (payload: { productId: number; quantity: number; replaceStoreIfDifferent?: boolean }) =>
    apiClient.post<Cart>("/cart/items", payload).then((r) => r.data),
  updateItem: (itemId: number, quantity: number) =>
    apiClient.patch<Cart>(`/cart/items/${itemId}`, { quantity }).then((r) => r.data),
  removeItem: (itemId: number) => apiClient.delete<Cart>(`/cart/items/${itemId}`).then((r) => r.data),
  clear: () => apiClient.delete<Cart>("/cart").then((r) => r.data),
};

export const groupApi = {
  list: (params?: {
    communityId?: number;
    storeId?: number;
    deliveryMethod?: DeliveryMethod;
    activeOnly?: boolean;
  }) => apiClient.get<GroupOrder[]>("/groups", { params }).then((r) => r.data),

  myGroups: () => apiClient.get<GroupOrder[]>("/groups/my").then((r) => r.data),

  getById: (id: number) => apiClient.get<GroupOrder>(`/groups/${id}`).then((r) => r.data),

  create: (payload: {
    title?: string;
    storeId: number;
    communityId?: number;
    deliveryMethod: DeliveryMethod;
    allocationMethod?: DeliveryAllocationMethod;
    pickupPointId?: number;
    addressId?: number;
    maxMembers?: number;
    closingInHours?: number;
  }) => apiClient.post<GroupOrder>("/groups", payload).then((r) => r.data),

  join: (id: number, addressId?: number) =>
    apiClient.post<GroupOrder>(`/groups/${id}/join`, addressId ? { addressId } : {}).then((r) => r.data),

  leave: (id: number) => apiClient.post<GroupOrder>(`/groups/${id}/leave`).then((r) => r.data),

  previewMatch: (payload: {
    storeId: number;
    communityId?: number;
    deliveryMethod: DeliveryMethod;
    pickupPointId?: number;
    addressId?: number;
  }) => apiClient.post<GroupMatchResult>("/groups/match/preview", payload).then((r) => r.data),

  autoMatch: (payload: {
    storeId: number;
    communityId?: number;
    deliveryMethod: DeliveryMethod;
    pickupPointId?: number;
    addressId?: number;
    createIfNoMatch?: boolean;
  }) => apiClient.post<GroupMatchResult>("/groups/match", payload).then((r) => r.data),

  messages: (id: number) =>
    apiClient.get<GroupChatMessage[]>(`/groups/${id}/messages`).then((r) => r.data),

  sendMessage: (
    id: number,
    payload: {
      content: string;
      messageType?: "TEXT" | "PRODUCT_SHARE" | "ANNOUNCEMENT";
      productId?: number | null;
    }
  ) => apiClient.post<GroupChatMessage>(`/groups/${id}/messages`, payload).then((r) => r.data),
};

export const orderApi = {
  checkout: (payload: {
    groupOrderId: number;
    deliveryMethod: DeliveryMethod;
    pickupPointId?: number;
    addressId?: number;
    paymentMethod: PaymentMethod;
    simulateFailure?: boolean;
  }) => apiClient.post<Order>("/checkout", payload).then((r) => r.data),

  list: () => apiClient.get<Order[]>("/orders").then((r) => r.data),
  getById: (id: number) => apiClient.get<Order>(`/orders/${id}`).then((r) => r.data),

  retryPayment: (orderId: number, payload: { paymentMethod: PaymentMethod; simulateFailure?: boolean }) =>
    apiClient.post<Payment>(`/payments/orders/${orderId}/retry`, payload).then((r) => r.data),

  myPayments: () => apiClient.get<Payment[]>("/payments/my").then((r) => r.data),
  myDeliveries: () => apiClient.get<Delivery[]>("/deliveries/my").then((r) => r.data),
  downloadReceiptPdf: async (orderId: number, orderNumber: string): Promise<{ filename: string }> => {
    const response = await apiClient.get<Blob>(`/orders/${orderId}/receipt.pdf`, {
      responseType: "blob",
    });
    const safeOrderNo = orderNumber.replace(/[^A-Za-z0-9._-]/g, "-");
    const filename = `GroupCart-Receipt-${safeOrderNo}.pdf`;
    const blob = new Blob([response.data], { type: "application/pdf" });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    link.rel = "noopener noreferrer";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 15000);
    return { filename };
  },
};

export const notificationApi = {
  list: () => apiClient.get<NotificationItem[]>("/notifications").then((r) => r.data),
  unreadCount: () => apiClient.get<{ unreadCount: number }>("/notifications/unread-count").then((r) => r.data),
  markRead: (id: number) => apiClient.patch<NotificationItem>(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => apiClient.post("/notifications/read-all").then((r) => r.data),
};

export const adminApi = {
  overview: () => apiClient.get<AdminOverview>("/admin/overview").then((r) => r.data),
  users: () => apiClient.get<User[]>("/admin/users").then((r) => r.data),
  toggleUserStatus: (id: number, enabled: boolean) =>
    apiClient.patch<User>(`/admin/users/${id}/status`, { enabled }).then((r) => r.data),
  communities: () => apiClient.get<Community[]>("/admin/communities").then((r) => r.data),
  createCommunity: (payload: Omit<Community, "id">) =>
    apiClient.post<Community>("/admin/communities", payload).then((r) => r.data),
  stores: () => apiClient.get<Store[]>("/admin/stores").then((r) => r.data),
  createStore: (payload: {
    code: string;
    name: string;
    description: string;
    communityId: number;
    addressText: string;
    minimumOrderValue: number;
    baseDeliveryFee: number;
    doorstepSurcharge: number;
    taxRatePercent?: number;
    defaultAllocationMethod?: DeliveryAllocationMethod;
    adminConfiguredDeliveryShare?: number | null;
    maxGroupMembersDefault: number;
    openingHours: string;
    active: boolean;
  }) => apiClient.post<Store>("/admin/stores", payload).then((r) => r.data),
  updateStore: (
    id: number,
    payload: {
      code: string;
      name: string;
      description: string;
      communityId: number;
      addressText: string;
      minimumOrderValue: number;
      baseDeliveryFee: number;
      doorstepSurcharge: number;
      taxRatePercent?: number;
      defaultAllocationMethod?: DeliveryAllocationMethod;
      adminConfiguredDeliveryShare?: number | null;
      maxGroupMembersDefault: number;
      openingHours: string;
      active: boolean;
    }
  ) => apiClient.put<Store>(`/admin/stores/${id}`, payload).then((r) => r.data),
  pickupPoints: () => apiClient.get<PickupPoint[]>("/admin/pickup-points").then((r) => r.data),
  createPickupPoint: (payload: {
    communityId: number;
    hubCategory?: PickupHubCategory;
    name: string;
    landmark: string;
    addressText: string;
    instructions: string;
    maxDailyCapacity: number;
    active: boolean;
  }) => apiClient.post<PickupPoint>("/admin/pickup-points", payload).then((r) => r.data),
  products: () => apiClient.get<Product[]>("/admin/products").then((r) => r.data),
  createProduct: (payload: {
    storeId: number;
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
  }) => apiClient.post<Product>("/admin/products", payload).then((r) => r.data),
  updateProduct: (
    id: number,
    payload: {
      storeId: number;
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
  ) => apiClient.put<Product>(`/admin/products/${id}`, payload).then((r) => r.data),
  deleteProduct: (id: number) => apiClient.delete(`/admin/products/${id}`),
  groups: () => apiClient.get<GroupOrder[]>("/admin/groups").then((r) => r.data),
  updateGroupStatus: (id: number, status: GroupOrderStatus) =>
    apiClient.patch<GroupOrder>(`/admin/groups/${id}/status`, { status }).then((r) => r.data),
  updateGroupAllocation: (
    id: number,
    allocationMethod: DeliveryAllocationMethod,
    adminConfiguredShare?: number | null
  ) =>
    apiClient
      .patch<GroupOrder>(`/admin/groups/${id}/allocation`, { allocationMethod, adminConfiguredShare })
      .then((r) => r.data),
  orders: () => apiClient.get<Order[]>("/admin/orders").then((r) => r.data),
  updateOrderStatus: (
    id: number,
    payload: {
      orderStatus: OrderStatus;
      deliveryStatus?: DeliveryStatus;
      courierName?: string;
      estimatedWindow?: string;
    }
  ) => apiClient.patch<Order>(`/admin/orders/${id}/status`, payload).then((r) => r.data),
  payments: () => apiClient.get<PaymentAdminItem[]>("/admin/payments").then((r) => r.data),
  refundPayment: (id: number, reason?: string) =>
    apiClient.post<PaymentAdminItem>(`/admin/payments/${id}/refund`, { reason }).then((r) => r.data),
};
