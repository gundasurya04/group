# GroupCart — Shop Together. Save Together.

GroupCart is a full-stack neighbourhood grocery group-buying platform where nearby customers in **gated and non-gated communities** combine grocery orders from local participating stores to unlock minimum order targets, split delivery fees fairly, chat in real time, and verify payments with an animated printable/PDF thermal receipt.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Tailwind CSS, Vite, Lucide React icons, Socket.IO Client, QRCode
- **Backend:** Node.js, Express.js, TypeScript, Socket.IO, Zod, BCrypt (`bcryptjs`), JWT (`jsonwebtoken`), PDFKit
- **Database:** PostgreSQL 17 (`17` relational tables with transactional `SELECT ... FOR UPDATE` row locking)
- **Legacy Reference Backend (`backend/`):** Initial Spring Boot + MySQL prototype preserved in `backend/` (built `target/` excluded via `.gitignore`)

> **Important Business & Simulation Rules**
> - **No automatic free delivery claims:** Minimum order targets and delivery savings depend strictly on configured participating store and partner fees.
> - **Privacy protection:** Fellow group members see only masked display names (e.g., `Rohan V.`) and order totals—never phone numbers, flat/house addresses, or private basket items.
> - **Simulated integrations:** Payment authorization, refunds, and delivery milestones operate in local simulation sandbox mode (`"simulated": true`); `PAID` thermal receipts are only issued for verified paid orders.

---

## Key Features Implemented

- **Editorial Reference Design & Exact Typography:** Warm Cream (`#F3F0E7`) canvas, Black (`#11110F`) ink & buttons with Cream text, Deep Forest Green (`#064C3B`) primary cards, Burgundy Red (`#74302A`) secondary cards, Mustard Yellow (`#C59A42`) & Navy Blue (`#172D55`) additional cards, and Muted Brown (`#7B634E`) progress bars, styled with `Playfair Display` (+ Italic) and `Inter` (`Regular` & `SemiBold`).
- **Interactive Side Pull-Cord Palette Variation:** Drag or tap the vertical cord on the right margin (`PullCordThemeSwitcher.tsx`) to sweep a curved divider across the viewport and toggle between Classic Warm Cream and the Bright Sunlit editorial variation with persistence across page refreshes.
- **Glass Shatter Opening Intro & Calm Pond Ripple Effect:** Real-time HTML5 3D glass-shatter reveal on load/refresh (`GlassShatterIntro.tsx` with `prefers-reduced-motion` support) paired with a fullscreen `pointer-events: none` water ripple canvas (`PondRippleOverlay.tsx`) responding to mouse moves, clicks, and idle raindrops (pauses automatically when browser tab is hidden).
- **Real-Time Socket.IO Group Chat & Smart Savings (`GroupChatPanel.tsx`):** Persistent PostgreSQL group chat supporting live messages, shared store product cards with quick `+ Add` to cart, system join notifications, and organizer announcements.
- **Option A ("Find Nearby Group") & Option B (Browse Pools):** Concurrent `FOR UPDATE` matching by community zone, store, delivery mode, pickup hub, capacity, and closing window, plus Equal / Proportional / Admin-configured delivery cost splits.
- **Animated Thermal Receipt (`ThermalReceiptOverlay.tsx`):** Top-to-bottom printer drop animation with `Download Receipt` (PDFKit vector PDF) and crisp `@media print` `Print Receipt` output.
- **Protected Admin Dashboard (`/admin`):** Operations overview KPIs, user/product/store/pickup/group/order/payment/refund management, and savings reports.

---

## Sample Test Accounts

| Role | Email | Password | Community |
|---|---|---|---|
| **Admin** | `admin@groupcart.local` | `Admin@123` | Greenwood Residency |
| **Customer** | `ananya@groupcart.local` | `Password@123` | Greenwood Residency (`Gated`, Indiranagar East Zone) |
| **Customer** | `rohan@groupcart.local` | `Password@123` | Greenwood Residency (`Gated`, Indiranagar East Zone) |
| **Customer** | `karthik@groupcart.local` | `Password@123` | Prestige Palm Meadows (`Gated`, Indiranagar East Zone) |
| **Customer** | `priya.m@groupcart.local` | `Password@123` | 12th Main HAL Layout (`Non-Gated`, Indiranagar East Zone) |
| **Customer** | `vikram@groupcart.local` | `Password@123` | Koramangala 4th Block (`Non-Gated`, Koramangala South Zone) |

---

## Setup & Execution Instructions

### 1. Start & Initialize PostgreSQL 17

```powershell
.\scripts\start-postgres.ps1
.\scripts\init-db.ps1
```

### 2. Start Node.js + Express + Socket.IO Backend (`http://localhost:8080`)

```powershell
.\scripts\start-backend.ps1
```

### 3. Start React TypeScript Frontend (`http://localhost:5173`)

```powershell
.\scripts\start-frontend.ps1
```

### 4. Optional Live Mobile HTTPS Tunnel

```powershell
.\scripts\start-phone-tunnel.ps1
```

### 5. Cloud Deployment (GitHub Pages + Render Backend)

1. **Deploy Backend & PostgreSQL (`render.yaml`):**
   - Go to Render -> **New +** -> **Blueprint** -> connect `https://github.com/gundasurya04/group`.
   - `render.yaml` provisions managed PostgreSQL 17 (`groupcart-db`) and Node.js Web Service (`groupcart-api`); on first startup the backend automatically creates all 17 tables and seeds demo data.
   - Note your Render URL, e.g. `https://groupcart-api.onrender.com`.

2. **Connect & Publish Frontend on GitHub Pages (`.github/workflows/deploy-pages.yml`):**
   - In your GitHub repo **Settings → Secrets and variables → Actions → Variables**, add:
     - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api`
     - `VITE_SOCKET_URL` = `https://<your-render-service>.onrender.com`
   - In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions** and run/re-run the **Deploy GroupCart Frontend to GitHub Pages** workflow.

### 6. Production Builds

```powershell
cd server; npm run build
cd ..\frontend; npm run build
```

See [docs/API.md](docs/API.md) for REST endpoint details.
