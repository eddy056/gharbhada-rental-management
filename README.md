# GharBhada — Rental Management System

A complete, automated rental management system for Nepal. **Bikram Sambat (BS) is the primary date system** everywhere — bills, due dates, lease dates, increments and receipts — while AD dates are stored alongside for sorting and overdue math.

Built with the MERN stack and designed to run at **$0/month**: MongoDB Atlas M0, Render free web service, Cloudflare Workers static frontend, and Google Drive / Cloudinary links for documents.

---

## What it does

| Area | Capability |
| --- | --- |
| **Bikram Sambat engine** | Offline BS ⇄ AD conversion for **2000–2100 BS** using an embedded exact month-length table. No APIs, no approximations. |
| **Tenants** | Auto IDs (`TNT-0001`), original vs current rent, water charge, due day, lease start/end (BS + AD), duplicate phone protection. |
| **Registration preview** | Live preview of every historical BS month, prorated first month toggle, increment schedule and opening outstanding — nothing is written until you confirm. |
| **Historical rent** | Generates every completed BS month from the lease start, excludes the running month, respects lease end, and never touches existing bills. |
| **Rent increments** | 10% compounding every 24 completed months: `originalRent × (1.10 ^ cycles)`. Water is never compounded, and old bills never change. |
| **Water charges** | Separate from rent, configurable default (NPR 200), stored on every ledger row. |
| **Rent ledger** | `LDG-2083-08-0001` style IDs, rent + water + total, paid/outstanding, due day clamped to real BS month length, days overdue, reminder status. |
| **Monthly generation** | Preview first, then generate for all active tenants. Duplicate-safe via a unique `(tenant, period)` index. Free cron endpoint for cron-job.org. |
| **Payments** | `PAY-0001` receipts, multiple/partial payments, **oldest-first auto allocation**, allocation preview, idempotency keys, printable receipts. |
| **Corrections** | Payments are never deleted. A formal **void** workflow recalculates every affected ledger and logs the audit trail. |
| **Dashboard** | BS month / property / room / tenant filters, expected rent + water, collected, outstanding, overdue, occupancy, status breakdown, 6-month trend, property income, upcoming dues, debtors and upcoming increments. |
| **Reminder center** | Unpaid + overdue bills with polite pre-filled **WhatsApp click-to-chat** messages (no unofficial bots). Prepared reminders are logged. |
| **Documents** | Google Drive / Cloudinary links organized by property, tenant and BS year. $0 storage. |
| **Automation log** | Immutable log of registrations, generation, payments, corrections, reminders, backups and errors. |
| **Backup** | One-click full JSON export plus tenants / ledger / payments / rent-history CSV downloads. |
| **Security** | JWT auth, bcrypt passwords, role checks (admin/manager), unique compound indexes, input validation on both ends. |

---

## Tech stack

- **Database:** MongoDB (Atlas M0 free tier) + Mongoose
- **API:** Node.js + Express (ESM)
- **UI:** React 18 + Vite + Tailwind CSS, lucide-react icons, framer-motion, Recharts
- **Dates:** `shared/bsDateEngine.js` — one file shared by backend and frontend
- **Tests:** Vitest + Supertest + mongodb-memory-server (real Mongo, no external service)

---

## Quick start (local, no MongoDB install)

You need **Node.js 18+** only.

```bash
# 1) install dependencies
npm run install:all

# 2) terminal A — start a free in-memory MongoDB on port 27018
npm run dev:db

# 3) terminal B — configure + seed the API
cd backend
cp .env.example .env
#   set MONGO_URI=mongodb://127.0.0.1:27018/gharbhada
#   set JWT_SECRET to any long random string
npm run seed -- --force      # demo portfolio, 76 bills, payments, documents
# or start clean with only the admin account:
npm run seed -- --empty --force
npm run dev                  # http://localhost:5000

# 4) terminal C — start the UI
cd frontend
npm run dev                  # http://127.0.0.1:5173
```

Sign in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`
(with the example file: `admin@example.com` / `change_me_strong`).

`npm run seed` **refuses to overwrite** a database that already has tenants unless you add `--force`.
The server itself only creates the admin and default settings when they are missing — it never wipes data.

---

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev:db` | Start the in-memory MongoDB dev database (writes `backend/.tmp-mongo-uri`). |
| `npm run dev:api` | Start the Express API (nodemon). |
| `npm run dev:web` | Start Vite. |
| `npm run seed` | Load the demo workspace (add `-- --force` to replace). |
| `npm run seed -- --empty --force` | Wipe everything and keep only the admin account (name from `ADMIN_NAME`, default **Aaditya Regmi**). |
| `npm test` | Run all 34 backend tests (date engine, rent engine, full API flow). |
| `npm run build` | Production build of the frontend. |
| `npm run deploy --prefix frontend` | Build and deploy the frontend to Cloudflare Workers. |

---

## Project structure

```
shared/bsDateEngine.js        Exact BS 2000–2100 conversion + helpers
backend/
  src/models/                 User, Property, Room, Tenant, RentLedger, Payment,
                              RentHistory, Document, Reminder, AutomationLog, Settings, Counter
  src/services/               rentEngine (increments, due dates, generation, status),
                              sequence, transaction, logService
  src/routes/                 auth, properties, rooms, tenants, ledger, payments,
                              dashboard, reminders, documents, rent-history,
                              automation-logs, backup, settings, rates, cron
  src/scripts/seed.js         Demo data loader
  tests/                      bsDateEngine, rentEngine, system (real Mongo)
frontend/src/
  pages/                      Dashboard, Tenants, Properties, Rooms, RentLedger,
                              Payments, RentHistory, Reminders, Documents,
                              AutomationLog, Settings, Login
  components/                 UI kit (Button, Card, Modal, BS date picker, …), layout
  lib/bs.js                   BS helpers reusing the shared engine
```

---

## Key rules implemented

- **Due-day clamping:** a due day of 31/32 in a 29-day BS month becomes day 29, and the ledger records `dueDayAdjusted` so the UI can explain it.
- **Historical booking:** lease start → last completed BS month. The current running month is billed by **Generate monthly rent**, not by registration.
- **Ledger status:** `paid` when outstanding is 0, `partial` when money arrived but a balance remains, `overdue` only after the AD due date passes, otherwise `unpaid`.
- **Immutability:** completed months keep their rent, water and due date. Changing settings or water charges only affects future bills.
- **Allocation:** a payment is split across the oldest unpaid months first (or pinned to one month). Voiding reverses the exact allocations.

---

## API overview

All routes except `/api/health`, `/api/auth/*` and the cron endpoint require `Authorization: Bearer <token>`.

```
POST /api/auth/register|login        GET /api/auth/me
GET|POST /api/properties             PUT|DELETE /api/properties/:id
GET|POST /api/rooms                  PUT|DELETE /api/rooms/:id
GET|POST /api/tenants                POST /api/tenants/preview
GET|PUT|DELETE /api/tenants/:id
GET /api/ledger?period=2083-08       GET /api/ledger/preview?period=
POST /api/ledger/generate            POST /api/ledger/overdue-check
GET /api/payments                    POST /api/payments
GET /api/payments/preview            POST /api/payments/:id/void
GET /api/dashboard/summary           GET /api/dashboard/filter-options
GET /api/reminders                   POST /api/reminders/:ledgerId/prepared
GET|POST /api/documents              PUT|DELETE /api/documents/:id
GET /api/rent-history                GET /api/automation-logs
GET /api/backup/json                 GET /api/backup/csv/:type
GET|PUT /api/settings                GET /api/settings/health
GET /api/settings/self-test          (in-app 8-point health/integrity check)
GET /api/rates/today                 (cached gold per tola + EUR/NPR for the topbar)
GET /api/rates/history?days=30       (daily gold/EUR snapshots behind the topbar chips)
GET /api/payments/:id/receipt        (CA-style PDF rent receipt)
GET /api/tenants/:id/ledger-summary  (B/F, billed, verified paid, pending, C/F)
POST /api/cron/generate-monthly      (header: x-cron-secret)
```

---

## Tests

```bash
cd backend && npm test
```

42 tests pass, covering:

- BS ⇄ AD round trips for every day from 2000–2100 BS.
- Compounding increments (15,000 → 16,500 → 18,150 → 19,965) and water isolation.
- Due-day clamping and first-month proration.
- Registration preview, atomic creation, duplicate phone/room guards.
- Monthly generation and duplicate prevention.
- Oldest-first allocation, idempotency, void + recalculation.
- Dashboard aggregates and JSON/CSV backups — against a real in-memory MongoDB.
- Rate cache TTLs (gold 30 min, EUR 60 min), stale-cache fallback when a source fails, and daily history snapshots.

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the beginner-friendly $0 deployment guide and **[PROJECT_STATUS.md](PROJECT_STATUS.md)** for what is built and verified.
