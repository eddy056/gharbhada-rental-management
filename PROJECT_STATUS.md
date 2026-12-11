# Project status — GharBhada Rental Management

_Last verified: 7 December 2026 (BS 2083-08-21)_

This is the working record of what is built, what was tested, and what is intentionally out of scope.

---

## Phase tracker

| Phase | Scope | Status |
| --- | --- | --- |
| **1** | Architecture, $0 hosting plan, folder structure, package manifests, `.env` templates, complete offline `bsDateEngine.js` (BS 2000–2100) + date tests | ✅ Complete |
| **2** | All Mongoose models, unique indexes, DB connection, JWT auth, settings bootstrap, idempotent seed | ✅ Complete |
| **3** | Properties/Rooms APIs, tenant registration preview, atomic tenant creation, historical rent generation, 2-year 10% compounding engine, water charges | ✅ Complete |
| **4** | Monthly generation (manual + secret cron), payments with oldest-first allocation, voids, dashboard aggregation, reminder center, JSON/CSV backup | ✅ Complete |
| **5** | React/Vite/Tailwind setup, auth screen, responsive layout, custom BS date picker, dashboard with Recharts, properties & rooms UI | ✅ Complete |
| **6** | Tenants UI with registration preview, rent ledger with generation modal, payments + allocation preview + printable receipt, rent history, reminder center (WhatsApp), documents, automation log, settings/backup | ✅ Complete |
| **7** | Automated system test suite + beginner-friendly $0 deployment guide | ✅ Complete |

---

## Verified evidence

### Backend test suite — 42/42 passing

```
✓ tests/bsDateEngine.test.js (10)   BS ⇄ AD round trips, month lengths, utilities
✓ tests/rentEngine.test.js (10)     compounding, water isolation, due clamping, proration, statuses
✓ tests/system.test.js (14)         real MongoDB (in-memory) end-to-end API flow
✓ tests/rates.test.js (8)           rate cache TTLs, source-failure fallback, daily snapshots
```

Topbar market rates (gold per tola, EUR→NPR) are cached in memory and stored once per day in `RateSnapshot`, which backs the trend popover on the chips (`GET /api/rates/history`). Rates reaching the last-known value continue to be served when the upstream source fails; history grows from real observations, so a fresh install starts with the days already fetched.

Reminder messages are generated in Nepali, and a bill only becomes overdue once its billing month has ended — the current running month stays “unpaid” (never overdue) until the month closes, even past the due day.

Command: `cd backend && npm test`

The system test proves, against a real Mongo instance:

- first-run admin registration + JWT
- property/room creation and duplicate room numbers rejected (409)
- registration preview returns 3 historical months and writes nothing
- confirm creates `TNT-0001`, occupies the room and generates the 3 bills (rent + water)
- duplicate active phone rejected (409)
- monthly generation creates one bill, then generates 0 on repeat (unique index)
- oldest-first allocation preview and payment, idempotency duplicate returns the same receipt
- void restores the ledger to `overdue` with 0 paid
- a 24-month-old lease produces 1 recorded increment, current rent 16,500, water still 200
- dashboard aggregates are accurate; JSON and CSV exports work

### Seed verified against a live database

`npm run seed -- --force` output:

```
Properties: 3 · Rooms: 10 (1 maintenance) · Tenants: 8
Bills: 76 · Payments: 8 (multi-month allocations)
1 long-term tenant with a completed increment
```

### Live API smoke test (Express on :5000)

| Endpoint | Result |
| --- | --- |
| `GET /api/health` | `status: ok`, BS date `2083-08-21` |
| `POST /api/auth/login` | 200, JWT issued |
| `GET /api/dashboard/summary` | 8 tenants, 80% occupancy, expected `NPR 224,200`, collected `NPR 142,580` |
| `GET /api/ledger?period=2083-08` | 8 bills |
| `GET /api/payments` | 8 receipts + method summary |
| `GET /api/reminders` | 3 open bills with WhatsApp links |
| `GET /api/rent-history` | 1 recorded increment + 6 upcoming |
| `GET /api/documents` | 3 documents |
| `GET /api/automation-logs` | 6 entries |
| `GET /api/settings/health` | `healthy`, transactions supported flag |
| `GET /api/ledger/preview?period=2083-09` | 8 tenants, `NPR 224,200` pending |

### Today's market rates in the topbar

Beside the BS date the topbar shows **gold per tola** and **€1 in NPR**, fetched by
`GET /api/rates/today` (cached 30 min for gold, 60 min for FX):

- Gold: Federation of Nepal Gold & Silver Dealers Association (`api.fenegosida.org`), hallmark per-tola rate.
- FX: `open.er-api.com` EUR base → NPR, updated daily.
- Hover shows the source, day-on-day gold change and update time; the chip hides on mobile to save space.
- If a source is unreachable the last cached value is served and the chip degrades gracefully.

### In-app self-test — 8/8 passing

`GET /api/settings/self-test` (available as **Settings → System health → Run self-test**) checks live:
BS anchor (2000-01-01 = AD 1943-04-14), 240 BS ⇄ AD round trips across 2000–2100, 2083 month lengths,
server clock, duplicate tenant/month bills, overpaid ledgers, void-without-reason and DB connection.

### Frontend

- `npm run build` succeeds (production bundle + split vendor chunks).
- Vite dev server serves the app at `http://127.0.0.1:5173` and proxies `/api` to the API successfully.
- **Not screenshot-reviewed** — the UI is verified by build + HTTP serving, not by visual inspection.

---

## Working feature checklist

### Dates
- [x] Exact BS ⇄ AD conversion for every day of BS 2000–2100
- [x] BS primary in UI, AD stored for overdue math
- [x] Custom BS date picker (year / month / day + "today", impossible days blocked)
- [x] Due-day clamping with `dueDayAdjusted` flag and UI note
- [x] Every ledger stores BS due date, AD due date and BS period start in AD

### Tenants
- [x] Auto tenant IDs `TNT-0001`
- [x] Original rent, current rent, due day, lease start/end, water enabled + charge, notes
- [x] Duplicate active phone prevented by a partial unique index + API check
- [x] Room must be vacant and belong to the selected property
- [x] Registration preview: property/room, lease, current rent, increment schedule, month-by-month table, totals, warnings
- [x] Prorate-first-month toggle + recalculate preview
- [x] Confirm writes tenant, room status, increment history and ledgers inside a transaction (compensating rollback on standalone)
- [x] Edit, move out (rooms freed), reactivate guard, delete only when no financial history

### Rent engine
- [x] Historical months from lease start to last completed BS month (current month excluded)
- [x] Lease end respected; duplicate `(tenant, period)` index
- [x] 10% compounding every 24 months (configurable), `RentHistory` records with effective BS/AD
- [x] Water separate and never compounded
- [x] Original/current rent and next increment surfaced on tenant profile and rent history page

### Ledger & billing
- [x] `LDG-2083-08-0001` codes, rent + water + total, paid, outstanding
- [x] Status rules paid / partial / unpaid / overdue; days overdue
- [x] Monthly generation preview, then confirm; cron endpoint with `x-cron-secret`
- [x] Automatic overdue sweep on boot and every 6 hours
- [x] CSV export from the ledger page

### Payments
- [x] `PAY-0001` receipts, multiple and partial payments
- [x] Specific-month or oldest-first auto allocation with live preview
- [x] Idempotency key prevents double submission
- [x] Void with mandatory reason, recalculation, audit log — never deletes
- [x] Printable receipt (browser print → PDF)

### Insight & operations
- [x] Dashboard filters: BS month, property, room, tenant
- [x] Human IDs for properties and rooms (`PRP-0001`, `ROM-0001`) shown in the UI
- [x] Reminder center BS-month filter; documents filter by property, tenant and BS year
- [x] In-app self-test runner (8 checks) that also writes an automation log entry
- [x] Rent + water + collected + outstanding + overdue KPIs, status breakdown, 6-month trend, property income
- [x] Upcoming dues, tenant balances, upcoming increments, pending generation CTA
- [x] Reminder center with WhatsApp click-to-chat and prepared-reminder logging
- [x] Documents vault (Drive/Cloudinary links) by category, property, tenant, BS year
- [x] Automation log with operation/status/search/pagination and error details
- [x] Settings: organisation, water, increment policy, due day, grace/reminder days, auto-generate, team users
- [x] System health card (DB, transactions, Node, engine range, uptime, counts, last activity)
- [x] Full JSON backup + 4 CSV exports (each logged)
- [x] JWT auth, bcrypt, admin vs manager, 401/403 handling, CORS allow-list

---

## Known limitations / deliberate scope

1. **Document uploads** are link-based (Google Drive / Cloudinary) by design — no paid storage or disk uploads. The free-tier requirement is met without extra services.
2. **WhatsApp** uses official click-to-chat links opened by you. No unofficial bot sends messages in the background.
3. **PDF receipts** use the browser's print-to-PDF; there is no server-side PDF library (keeps dependencies free and light).
4. **Standalone MongoDB** (without a replica set) cannot run real multi-document transactions; the registration flow detects this and uses a compensating rollback, clearly reported in the summary and logs. Atlas M0 supports real transactions.
5. **UI visual review** was not performed with a browser screenshot tool. Build, HTTP serving and API integration are verified; colours/spacing should be checked once by eye.
6. **Property/room IDs** now include human codes (`PRP-0001`, `ROM-0001`) but documents and reminders continue to reference tenants by their `TNT-` codes.
7. **Single-currency** (NPR) by design.

---

## Fresh-start mode (current local database)

The demo database has been wiped and re-created with **no rent data**:

```bash
cd backend
npm run seed -- --empty --force
```

- Properties, rooms, tenants, bills, payments, documents, reminders, logs: **0**
- One admin: **Aaditya Regmi** (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`)
- Default organisation settings: GharBhada Rental, NPR, 10% every 24 months, due day 5
- Every screen shows its onboarding empty state; the dashboard shows the setup checklist.

Use `npm run seed -- --force` to bring back the demo portfolio, or add real data through the UI.

## Visual QA pass (headless Chrome)

Every screen was driven in Chrome at 1440×1000, in dark mode and at 390×844 mobile. Fixed during review:

- Dashboard crashed after login (`s.counts.overdue` → `data.counts.overdue`).
- BS-month labels rendered `undefined` in the generate dialog, receipts and reminder filter (`periodLabel` now returns `{ en, np }`).
- BS date picker truncated the year/month; now a compact 4-column layout with a today shortcut.
- Payment receipts showed `2083-08` instead of a full BS date (seed now stores a complete paid date).
- Payments table now abbreviates long allocations (`Jestha 2083 +5 more`) with the full list in the tooltip.
- Room rent now uses the NPR formatter instead of a rupee glyph; room action buttons stay visible on touch screens.
- Lease end is now an explicit “Set an end date” control, so an open-ended lease no longer looks like it ends today.
- Removed decorative notification dots that implied unread reminders in an empty workspace.
- Login hint now explains that seeded credentials can be overridden by `backend/.env`.
- Added a disabled-state tooltip to “Add tenant” when no property/room exists yet.

## Currently running (local verification session)

| Service | URL | State |
| --- | --- | --- |
| MongoDB (in-memory dev database) | `mongodb://127.0.0.1:27018/gharbhada` | running (`backend/devdb.mjs`) |
| API | http://localhost:5000 | running, health 200 |
| Web UI | http://127.0.0.1:5173 | running, proxy 200 |

These are development processes only; stop them with Ctrl+C in their terminals (or kill the node processes).
The in-memory database is **not persistent** — restarting `devdb` starts empty, so re-run the seed.
For a persistent database use MongoDB Atlas (see DEPLOYMENT.md).

## Credentials for the local demo

Defined by `backend/.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
With the example file: **admin@example.com / change_me_strong**.
If no `.env` exists, the seed defaults to **admin@rental.local / admin123**.
The administrator's display name comes from `ADMIN_NAME` (default **Aaditya Regmi**).

> Change these before deploying anywhere public.

---

## How to re-verify from scratch

```bash
cd backend && npm test          # 34 tests
cd ../frontend && npm run build # production bundle

# live demo
npm run dev:db                  # terminal A
cd ../backend && npm run seed -- --force && npm run dev   # terminal B
cd ../frontend && npm run dev   # terminal C
```

Then open <http://127.0.0.1:5173> and sign in.
