# GroupCart REST API Documentation

Base URL: `http://localhost:8080/api`  
Authentication: Stateless JWT Bearer token (`Authorization: Bearer <accessToken>`)  
Content-Type: `application/json`

> **Simulated Integrations Notice**  
> Payment processing, refunds, and courier dispatch are simulated locally (`"simulated": true`) for prototype demonstration.

---

## 1. Error Format (`ApiError`)

```json
{
  "timestamp": "2026-12-09T10:15:00.123",
  "status": 400,
  "error": "Bad Request",
  "message": "Group minimum order target of ₹200.00 is not met yet (current: ₹180.00).",
  "path": "/api/checkout",
  "fieldErrors": {}
}
```

---

## 2. Authentication & Profile

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Service health status |
| `POST` | `/api/auth/register` | Public | Register a new `CUSTOMER` (`GATED` or `NON_GATED` community + flat/locality address), create cart, return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate email + BCrypt password, return JWT |
| `GET` | `/api/users/me` | Authenticated | Profile, primary community, delivery & notification preferences |
| `PUT` | `/api/users/me` | Authenticated | Update personal info, primary community, delivery & notification preferences |

---

## 3. Communities, Addresses & Pickup Points

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/communities` | Public | List active gated & non-gated communities and delivery zones |
| `GET` | `/api/pickup-points?communityId=` | Public | List active pickup hubs (`CLUBHOUSE`, `SECURITY_RECEPTION`, `LOCAL_PICKUP_LOCATION`, etc.) |
| `GET` | `/api/addresses` | Authenticated | List saved gated/non-gated addresses |
| `POST` | `/api/addresses` | Authenticated | Add address |
| `PATCH` | `/api/addresses/{id}/default` | Authenticated | Set default doorstep address |
| `DELETE` | `/api/addresses/{id}` | Authenticated | Delete address |

---

## 4. Participating Stores & Grocery Catalog

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/stores` | Public | List stores with minimum order targets, delivery fees, doorstep surcharges, tax %, and default allocation mode |
| `GET` | `/api/products?storeId=&category=&q=` | Public | Browse/search active INR grocery items |
| `GET` | `/api/products/categories` | Public | List active grocery categories |

---

## 5. Shopping Cart

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/cart` | Authenticated | Fetch cart with server-calculated INR subtotal |
| `POST` | `/api/cart/items` | Authenticated | Add product (`productId`, `quantity`, `replaceStoreIfDifferent`) |
| `PATCH` | `/api/cart/items/{itemId}` | Authenticated | Update quantity (`0` removes item) & sync active group pools |
| `DELETE` | `/api/cart/items/{itemId}` | Authenticated | Remove item |
| `DELETE` | `/api/cart` | Authenticated | Clear cart |

---

## 6. Neighbourhood Group Orders & Matching Algorithm

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/groups?communityId=&storeId=&deliveryMethod=&activeOnly=true` | Public | List active groups (fellow member emails/addresses/product lists are privacy-masked) |
| `GET` | `/api/groups/my` | Authenticated | Groups joined/checked out by current user |
| `GET` | `/api/groups/{id}` | Public | Live group progress, masked member contributions, delivery share breakdown |
| `POST` | `/api/groups` | Authenticated | Create group with delivery mode & cost allocation (`EQUAL`, `PROPORTIONAL`, `ADMIN_CONFIGURED`) |
| `POST` | `/api/groups/{id}/join` | Authenticated | Join group under MySQL `PESSIMISTIC_WRITE` row lock |
| `POST` | `/api/groups/{id}/leave` | Authenticated | Leave group prior to payment confirmation |
| `POST` | `/api/groups/match/preview` | Authenticated | Preview best compatible candidate + matched criteria |
| `POST` | `/api/groups/match` | Authenticated | Find Nearby Group: auto-join best compatible group or create new group |

---

## 7. Checkout, Simulated Payments & 10-Step Order Tracking

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/checkout` | Authenticated | Server-side INR price/stock verification, min-target check, split base + doorstep + tax calc, simulated payment & delivery |
| `GET` | `/api/orders` | Authenticated | My orders with 10-step status, payment & delivery info |
| `GET` | `/api/orders/{id}` | Authenticated | Single order detail |
| `GET` | `/api/payments/my` | Authenticated | My payment history |
| `POST` | `/api/payments/orders/{orderId}/retry` | Authenticated | Retry a `FAILED` or `PENDING` simulated payment |
| `GET` | `/api/deliveries/my` | Authenticated | My simulated deliveries |
| `GET` | `/api/deliveries/orders/{orderId}` | Authenticated | Tracking detail for order |

---

## 8. Notifications

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/notifications` | Authenticated | Latest notifications |
| `GET` | `/api/notifications/unread-count` | Authenticated | Unread notification count |
| `PATCH` | `/api/notifications/{id}/read` | Authenticated | Mark one read |
| `POST` | `/api/notifications/read-all` | Authenticated | Mark all read |

---

## 9. Protected Administrator APIs (`ROLE_ADMIN`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/overview` | Users, active groups, total/pending/completed orders, group value, GMV, avg group size, participation %, savings |
| `GET` / `PATCH` | `/api/admin/users`, `/api/admin/users/{id}/status` | View & enable/disable customer accounts |
| `GET/POST/PUT` | `/api/admin/communities`, `/api/admin/communities/{id}` | Manage gated & non-gated communities |
| `GET/POST/PUT` | `/api/admin/stores`, `/api/admin/stores/{id}` | Manage store thresholds, delivery charges, taxes & allocation mode |
| `GET/POST/PUT` | `/api/admin/pickup-points`, `/api/admin/pickup-points/{id}` | Manage common pickup hubs |
| `GET/POST/PUT/DELETE` | `/api/admin/products`, `/api/admin/products/{id}` | Add, edit INR prices/stock, or deactivate products |
| `GET/PATCH` | `/api/admin/groups`, `/api/admin/groups/{id}/status`, `/api/admin/groups/{id}/allocation` | Inspect groups, transition status, or switch Equal/Proportional/Admin-Configured allocation |
| `GET/PATCH` | `/api/admin/orders`, `/api/admin/orders/{id}/status` | Advance order & simulated delivery statuses |
| `GET/POST` | `/api/admin/payments`, `/api/admin/payments/{id}/refund` | View all payments & trigger simulated refunds |
