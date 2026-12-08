# SwiftParcel — Full Stack Courier Booking & Tracking System

**Course:** ITUE301 Practical Examination  
**Student Roll Number:** `24IT009` | **Batch:** `A1`

SwiftParcel is a full-stack courier booking and parcel tracking platform built with **React + Vite**, **Node.js + Express.js**, and **MongoDB + Mongoose**. It supports customer registration and JWT authentication, dynamic fare estimation, hub availability validation, parcel status progression for courier agents, server-side response caching with `node-cache`, and asynchronous non-blocking booking notifications using Node.js `EventEmitter`.

---

## Technologies Used

- **Frontend:** React 18, Vite 6, React Router v7, Axios, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `node-cache`, `cors`, `dotenv`
- **Database:** MongoDB Atlas (Mongoose ODM)

---

## Project Folder Structure

```text
itue301-exam-24it009-A1/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   │   └── logo.svg
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── ParcelCard.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── BookParcelPage.jsx
│   │   │   ├── MyParcelsPage.jsx
│   │   │   └── AgentPanel.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── config/
│   │   ├── cache.js
│   │   ├── db.js
│   │   └── seedHubs.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── hubController.js
│   │   └── parcelController.js
│   ├── events/
│   │   └── parcelEvents.js
│   ├── listeners/
│   │   └── notificationListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── requestLogger.js
│   │   └── validateParcel.js
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Hub.js
│   │   └── Parcel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── hubRoutes.js
│   │   └── parcelRoutes.js
│   ├── scripts/
│   │   └── makeAgent.js
│   ├── tests/
│   │   ├── api.test.js
│   │   └── unit.test.js
│   ├── utils/
│   │   ├── chargeCalculator.js
│   │   └── trackingId.js
│   ├── package.json
│   └── server.js
├── .env.example
├── .gitignore
└── README.md
```

---

## MongoDB Atlas Setup

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
2. Under **Database Access**, create a database user with **Read and write to any database** permissions.
3. Under **Network Access**, add your current IP address (or `0.0.0.0/0` temporarily for practical exam evaluation).
4. Click **Connect -> Drivers**, copy the Node.js connection string, and replace `<username>`, `<password>`, and database name (`swiftparcel`).
5. On first backend startup (`node server.js`), `config/seedHubs.js` automatically seeds 4 courier hubs (3 operational + 1 non-operational) if the `hubs` collection is empty.

---

## Environment Variables

### Backend (`.env` at project root or inside `backend/`)

Copy `.env.example` to `.env` and fill in your values (never commit `.env` to Git):

```env
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/swiftparcel?retryWrites=true&w=majority
JWT_SECRET=your_random_secure_secret_key
PORT=5000
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## Installation & Run Commands

### Backend

```bash
cd backend
npm install
node server.js
```

Optional backend scripts:
- `npm run dev` — Run with Node file watcher (`node --watch server.js`)
- `npm run test:unit` — Offline verification (schema rules, middleware, charge logic, cache, EventEmitter)
- `npm test` — Live MongoDB integration test suite (requires `.env` with `MONGO_URI`)
- `npm run make-agent -- user@example.com` — Promote a registered customer to `agent` role to test `AgentPanel`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend production build:

```bash
cd frontend
npm run build
```

---

## API Endpoint Documentation

Base URL: `http://localhost:5000/api/v1`

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Registers a new user (always assigns `customer` role), hashes password with `bcrypt`, returns JWT (`1h`). |
| `POST` | `/auth/agent-register` | Public (Station Code) | Registers a Hub Agent by verifying a private station code in `backend/config/stationCodes.json` and binding `assignedHubId`. |
| `POST` | `/auth/login` | Public | Verifies credentials via `bcrypt.compare` and returns JWT (`{ id, role }`, `1h`) + customer profile. |
| `GET` | `/hubs` | Public | Returns all courier hubs; cached in `node-cache` for 60s with `X-Cache: MISS` or `X-Cache: HIT`. |
| `PATCH` | `/hubs/:id` | Agent / Admin | Updates hub fields (e.g., `isOperational`) and invalidates the `/hubs` cache. |
| `POST` | `/parcels` | Authenticated | Validates payload, checks operational hub, computes charge server-side, saves parcel, emits `parcel-booked`. |
| `GET` | `/parcels/my` | Authenticated | Returns the logged-in customer's parcels sorted newest first, populated with hub `name` and `city`. |
| `PATCH` | `/parcels/:id/cancel` | Owner | Verifies `parcel.customerId === req.user.id` and `status === 'booked'`, then marks parcel `cancelled`. |
| `PATCH` | `/parcels/:id/status` | Agent / Admin | Enforces sequential progression: `booked -> in-transit -> out-for-delivery -> delivered`. |
| `GET` | `/parcels` | Agent / Admin | Helper endpoint used by `AgentPanel` to list all parcels for status dispatch management. |
| `GET` | `/locations/search?q=` | Public | Searches pan-India cities, areas, and 6-digit pincodes via India Post & OpenStreetMap APIs for booking autocomplete. |

### Charge Calculation Formula (Calculated Server-Side & Previewed Live on Frontend)

- **Standard:** `Math.round(50 + 20 * weightKg)`
- **Express:** `Math.round((50 + 20 * weightKg) * 1.5)`

---

## Richardson Maturity Model Level

This API achieves **Level 2** of the Richardson Maturity Model because it separates resources into clean, versioned URIs (`/api/v1/hubs`, `/api/v1/parcels`) and uses proper HTTP verbs (`GET`, `POST`, `PATCH`) with meaningful HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It does not implement Level 3 HATEOAS hypermedia links in response bodies, keeping payloads lightweight and straightforward for client consumption.

---

## Performance Evidence: Lazy Loading (`AgentPanel`)

`AgentPanel` is split into an on-demand chunk using `React.lazy(() => import('./pages/AgentPanel'))` wrapped in `<Suspense>`, so regular customers never download agent dashboard code during initial load.

### Actual Measured Vite Production Build (`npm run build`)

| Build Mode | Main JS Bundle (`dist/assets/index-*.js`) | Main JS (gzip) | Separate `AgentPanel` Chunk | Total Chunks |
| :--- | :--- | :--- | :--- | :--- |
| **Before Lazy Loading** (static import) | `291.06 kB` | `94.25 kB` | None (`0 kB`) | 1 JS chunk |
| **After Lazy Loading** (`React.lazy` + `Suspense`) | `288.42 kB` | `94.04 kB` | `7.44 kB` (`2.36 kB` gzip) | 2 JS chunks |

### How to Capture Build Output & Slow 3G Network Screenshots

1. **Build Output Screenshot:** Run `cd frontend && npm run build` in the terminal and capture the Vite chunk output table showing `dist/assets/AgentPanel-*.js`.
2. **Slow 3G Network Tab Screenshot:**
   - Start frontend (`npm run preview` or `npm run dev`) and open Chrome DevTools (`F12`) -> **Network** tab.
   - Select **Slow 3G** from the throttling dropdown and check **Disable cache**.
   - Log in as a customer and visit `/my-parcels` — verify `AgentPanel-*.js` is **not** downloaded.
   - Log in as an `agent` user and navigate to `/agent` — capture the Network waterfall showing `AgentPanel-*.js` loading dynamically via Suspense.

---

## Cache Performance (`GET /api/v1/hubs`) — Measured Timing Table

`GET /api/v1/hubs` caches the hub list for **60 seconds** using `node-cache` and attaches the `X-Cache` response header (`MISS` when fetched from MongoDB Atlas, `HIT` when served from memory). Any `PATCH /api/v1/hubs/:id` call invalidates the cache.

Measured live against MongoDB Atlas (46 pan-India hubs):

| Request # | Cache State (`X-Cache`) | Response Time (ms) | Notes |
| :--- | :--- | :--- | :--- |
| 1 | `MISS` | `36.98 ms` | After `PATCH /api/v1/hubs/:id` invalidation |
| 2 | `MISS` | `35.48 ms` | After `PATCH /api/v1/hubs/:id` invalidation |
| 3 | `MISS` | `38.48 ms` | After `PATCH /api/v1/hubs/:id` invalidation |
| **Average MISS** | — | **`36.98 ms`** | `(36.98 + 35.48 + 38.48) / 3` (MongoDB Atlas query) |
| 1 | `HIT` | `2.89 ms` | Served directly from `node-cache` RAM |
| 2 | `HIT` | `1.83 ms` | Served directly from `node-cache` RAM |
| 3 | `HIT` | `1.57 ms` | Served directly from `node-cache` RAM |
| **Average HIT** | — | **`2.10 ms`** | `(2.89 + 1.83 + 1.57) / 3` (~17.6x faster) |

---

## Scaling Analysis: 3 Backend Instances Behind a Load Balancer

When SwiftParcel is scaled horizontally to **3 Node.js backend instances** behind a load balancer (e.g., NGINX or AWS ALB):

1. **Why `node-cache` fails across instances (Cache Inconsistency):**
   - `node-cache` stores data inside each individual Node.js process's RAM.
   - If an agent sends `PATCH /api/v1/hubs/:id` to **Instance 1**, only Instance 1 invalidates its local cache. **Instance 2** and **Instance 3** continue serving stale hub data for up to 60 seconds until their local TTL expires, causing inconsistent responses (`X-Cache: HIT` with outdated data).
2. **Why in-process `EventEmitter` is isolated per instance:**
   - Node.js `EventEmitter` operates strictly within a single process's memory event loop.
   - An event emitted on Instance 1 can only invoke listeners registered on Instance 1. If the instance crashes or restarts during the 2-second notification delay, the pending SMS/email job is permanently lost. Also, background work consumes CPU/memory on the same web worker serving API traffic.
3. **Production Solution (Stateless Architecture):**
   - **Shared Cache -> Redis:** Replace `node-cache` with a centralized **Redis** cluster. All 3 instances read from and invalidate the exact same Redis key, ensuring strong cache consistency across the fleet.
   - **Background Events -> Message Queue (RabbitMQ / BullMQ):** Instead of in-process `EventEmitter`, publish a `parcel-booked` job to **RabbitMQ** (or Redis-backed **BullMQ**). Separate worker processes consume jobs asynchronously with retries and dead-letter queues.
   - **Stateless Architecture Alignment:** Storing neither cache nor pending background jobs inside web-server RAM makes every API instance completely **stateless**, allowing the load balancer to route any request to any instance and enabling safe auto-scaling or rolling restarts without data loss.

---

## Screenshots Checklist (For Practical Submission)

- [ ] **Login / Register Page** showing SwiftParcel dashboard branding
- [ ] **Book Parcel Page** with live dynamic fare calculation & returned `trackingId` banner
- [ ] **My Parcels Page** showing coloured status badges, `EXPRESS` badge, filter tabs, and `Cancel` button only on `booked` parcels
- [ ] **Agent Panel** showing operational/non-operational hub toggles (`X-Cache` badge) and parcel status progression
- [ ] **Vite Build Output** showing separate `AgentPanel-*.js` chunk
- [ ] **Chrome DevTools Network Tab (Slow 3G)** showing `AgentPanel` chunk lazy-loaded only on `/agent`
- [ ] **Postman Collection Results** for all 8 APIs including `X-Cache: MISS` / `X-Cache: HIT` timings and error responses (`400`, `401`, `403`, `404`, `409`)
- [ ] **Backend Terminal Logs** showing `[HTTP]` request timings and `[NOTIFY] start` / `[NOTIFY] done` (2 seconds after `POST /api/v1/parcels` returns)
