# Deploy for $0/month — beginner guide

You need three free accounts: **MongoDB Atlas**, **Render**, **Cloudflare**.
No credit card is required for any of them at the time of writing.

```
Browser ──▶ Cloudflare Workers (React static build)
                │  VITE_API_URL
                ▼
         Render Web Service (Express API) ──▶ MongoDB Atlas M0
                ▲
                └── cron-job.org (daily keep-alive + monthly billing)
```

---

## Live deployment

| Piece | URL |
| --- | --- |
| Frontend (Cloudflare Worker) | <https://gharbhada-frontend.eddytiano.workers.dev> |
| Frontend (custom domain) | `https://rent.aadityaregmi.com.np` — attached to the Worker, awaits the nameserver switch below |
| API (Render, Singapore, free) | <https://gharbhada-api-x5ut.onrender.com/api/health> |
| Source | <https://github.com/eddy056/gharbhada-rental-management> |
| Database | MongoDB Atlas `gharbhada` on `cluster0.oluk30r.mongodb.net` |

The Worker's `VITE_API_URL` points at the API, and the API's `CLIENT_URL` allows
both frontend origins (`workers.dev` and `rent.aadityaregmi.com.np`).

> **Push does not auto-deploy.** The service builds from a public repo with no
> GitHub App connection, so trigger a deploy after pushing:
> `curl -X POST -H "Authorization: Bearer $RENDER_API_KEY" https://api.render.com/v1/services/srv-dce1ojugekts73dvk340/deploys`
>
> **Custom domain needs the zone on Cloudflare.** `rent.aadityaregmi.com.np` is
> already registered as a Worker custom domain, but Cloudflare only serves it once
> `aadityaregmi.com.np` is an active zone in the account (currently on
> `dns31/dns32.thulo.com`, status *Pending Nameserver Update*). A CNAME at thulo
> pointing at `*.workers.dev` does **not** work — Cloudflare has no certificate for
> that hostname and the TLS handshake is rejected. Switch the nameservers in the
> thulo panel to the pair shown in the Cloudflare dashboard instead.

---

## 1) MongoDB Atlas — free database (M0)

1. Create an account at <https://www.mongodb.com/cloud/atlas/register>.
2. **Build a Database → M0 FREE → AWS → any nearby region (Mumbai/Singapore)** → Create.
3. **Database Access → Add New Database User**
   - Username: `gharbhada`
   - Password: generate one and save it (you will need it in the URI).
   - Role: *Read and write to any database*.
4. **Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`)**.
   Render's free tier uses changing IPs, so this is required.
5. **Connect → Drivers → Node.js** and copy the URI. It looks like:

```
mongodb+srv://gharbhada:<password>@cluster0.abcd123.mongodb.net/?retryWrites=true&w=majority
```

6. Add the database name **before** the `?`:

```
mongodb+srv://gharbhada:<password>@cluster0.abcd123.mongodb.net/gharbhada?retryWrites=true&w=majority
```

M0 is a replica set, so the API's multi-document **transactions are fully supported**.

---

## 2) Render — free API hosting

1. Push this project to a GitHub repository.
2. <https://dashboard.render.com> → **New + → Blueprint** → pick the repo.
   Render reads the `render.yaml` at the project root and creates the service
   automatically (root `backend`, `npm install` → `npm start`, health check
   `/api/health`, free plan, Singapore region).

   Prefer clicking it manually? **New + → Web Service** → connect the repo and use:

   - **Name:** `gharbhada-api`
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
   - **Health Check Path:** `/api/health`

3. **Environment → Add Environment Variable** (the Blueprint asks for the
   `sync: false` ones when you create it; `JWT_SECRET` and `CRON_SECRET` are
   generated for you):

| Key | Value |
| --- | --- |
| `MONGO_URI` | your Atlas URI from step 1 |
| `JWT_SECRET` | a long random string (e.g. 40+ chars) |
| `JWT_EXPIRES_IN` | `7d` |
| `ADMIN_EMAIL` | your email |
| `ADMIN_PASSWORD` | a strong password |
| `CRON_SECRET` | another long random string |
| `CLIENT_URL` | `https://gharbhada-frontend.eddytiano.workers.dev` (already set in `render.yaml`; comma-separate multiple origins) |
| `NODE_ENV` | `production` |

4. Deploy. Open `https://gharbhada-api-x5ut.onrender.com/api/health` — you should see `{"status":"ok",...}`.

> First boot creates the administrator (from `ADMIN_EMAIL` / `ADMIN_PASSWORD`) and default settings **only if the database is empty**. Existing data is never overwritten. Do **not** run the demo seed on production unless you truly want sample records.

> Render free services sleep after ~15 minutes idle. The first request afterwards takes ~30–60 seconds. The keep-alive job below prevents most of that.

> The service name must be free. If `gharbhada-api` is already taken by another
> Render service, Render gives the new one a hostname like
> `gharbhada-api-9f2k.onrender.com` — use that exact origin for `CLIENT_URL` and
> `VITE_API_URL`, then rebuild the frontend.

### Loading data into Atlas

Run the seeder **from your machine**, pointed at the production database — the
Render shell is not needed:

```bash
cd backend

# demo workspace: 3 properties, 10 rooms, 8 tenants, 76 BS bills, sample payments
MONGO_URI="mongodb+srv://gharbhada:<password>@cluster0.xxxxx.mongodb.net/gharbhada" npm run seed

# or start clean: everything wiped, admin account kept
MONGO_URI="..." npm run seed -- --empty --force
```

`npm run seed` refuses to touch a database that already has tenants unless you add
`--force`. The admin comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env`
(set them first — the seeded account uses those credentials).

---

## 3) Cloudflare — free frontend hosting (Workers Static Assets)

The frontend ships as a static SPA on Cloudflare's free plan. `frontend/wrangler.jsonc`
deploys the Vite build output with `not_found_handling: single-page-application`,
so refreshing `/tenants` serves `index.html` instead of a 404.

1. Authenticate once (opens a browser):

```bash
npx wrangler login
```

2. Save the API origin for the build. Vite inlines `VITE_API_URL` at **build** time,
   so it must be set before `npm run deploy`:

```bash
cd frontend
echo "VITE_API_URL=https://gharbhada-api-x5ut.onrender.com" > .env.production
```

   `.env.production` is build input only; use `.env.local` for a different local value.

3. Build and deploy:

```bash
npm run deploy     # vite build + wrangler deploy
```

The first deploy prints the live URL, e.g. `https://gharbhada-frontend.<your-subdomain>.workers.dev`.
The Worker name is set in `frontend/wrangler.jsonc` (`gharbhada-frontend`).

4. Go back to Render → set `CLIENT_URL` to that exact origin (comma-separate several)
   → save. Without it the browser blocks the API calls with a CORS error.

> Cloudflare Workers Builds can deploy on every push: connect the repo, set root
> directory `frontend`, build command `npm run build`, deploy command
> `npx wrangler deploy`, and add `VITE_API_URL` as a build environment variable.

### Alternative: Vercel

Import the repo with **Root Directory** `frontend`, preset **Vite**, output `dist`,
and `VITE_API_URL` as above. `frontend/vercel.json` already rewrites all paths to
`index.html`. Then point Render's `CLIENT_URL` at the Vercel URL.

### Alternative: Netlify

Build `npm run build`, publish `frontend/dist`, redirect `/* → /index.html 200`.

---

## 4) Free cron — automation + keep-alive

Create an account at <https://cron-job.org> (free).

**Job A — keep the API awake** (prevents full cold starts)
- URL: `https://gharbhada-api-x5ut.onrender.com/api/health`
- Schedule: every 10 minutes (or `*/9 * * * *` from cPanel — see below)
- Method: GET

**Job B — generate monthly rent automatically**
- URL: `https://gharbhada-api-x5ut.onrender.com/api/cron/generate-monthly`
- Method: **POST**
- Header: `x-cron-secret: <your CRON_SECRET>`
- Body (optional): `{"period":"2083-09"}` — omit it to use the current BS month.
- Schedule: daily at 06:00 Asia/Kathmandu. Running daily is safe: existing bills are skipped by the unique `(tenant, period)` index, and new ones are created when the BS month flips.

The endpoint never needs a login token — only the secret header.

### Alternative: cPanel cron (9-minute keep-alive)

No third-party account needed if you already have cPanel hosting. Open
**cPanel → Advanced → Cron Jobs → Add New Cron Job**, choose *Once Per Minute*
then edit the minute field to `*/9`, and paste the command:

```bash
*/9 * * * * /usr/bin/curl -s -m 45 -o /dev/null https://gharbhada-api-x5ut.onrender.com/api/health
```

If `curl` is not available on the host, use:

```bash
*/9 * * * * /usr/bin/wget -q -O /dev/null https://gharbhada-api-x5ut.onrender.com/api/health
```

Any interval under 15 minutes keeps the free Render instance from sleeping.

---

## 5) Daily use

1. Sign in at your Cloudflare URL.
2. **Properties → Add property → Rooms → Add room.**
3. **Tenants → Add tenant** → fill the lease start (BS) → **Preview registration** → confirm.
   Historical BS bills are generated and the room becomes occupied.
4. **Rent ledger → Generate monthly rent** at the start of each BS month (or let cron do it).
5. Collect rent from the ledger — choose a specific month or auto-allocate oldest first.
6. **Reminder center** → WhatsApp a polite pre-filled reminder.
7. **Settings & backup → Full JSON backup** now and then; store it in Google Drive.

---

## Documents at $0

Option A (simplest): upload the file to Google Drive → *Share → Anyone with the link → Copy link* → **Documents → Add document** and paste the link.

Option B: upload to Cloudinary's free tier and paste the delivery URL.

Only metadata and the link are stored in MongoDB; no paid storage or server disk is used.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Cannot reach the server` in the UI | `VITE_API_URL` missing/incorrect, or the Render service is asleep. Open `/api/health` first. On Cloudflare, rebuild with `npm run deploy` after setting `VITE_API_URL` — it is baked in at build time. |
| The frontend calls an old/different API | `VITE_API_URL` in `frontend/.env.production` must be the **new** service hostname; rebuild with `npm run deploy` after changing it. |
| CORS error in browser console | Set `CLIENT_URL` on Render to the exact frontend origin (add the `*.workers.dev` URL) and redeploy. |
| `401 Not authorized` right after login | `JWT_SECRET` was changed/removed on Render — sign in again. |
| Atlas connection timeout | Network Access must allow `0.0.0.0/0`; check the password in `MONGO_URI`. |
| Bills not appearing | Tenant lease start must be in a completed month; the running month is generated separately. |
| Cron returns 401 | `x-cron-secret` header must exactly match `CRON_SECRET`. |
| Duplicate key error on tenant | That phone already has an active tenant; use a different phone or mark the old one moved out. |
| Transactions warning in logs | The API is running on a standalone MongoDB; multi-document writes use the compensating rollback path. Atlas M0 supports real transactions. |

---

## Backups & restore

- **Settings & backup** downloads a full JSON file and four CSVs.
- To restore the JSON into a fresh Atlas database:

```bash
mongoimport --uri "mongodb+srv://.../gharbhada" \
  --collection tenants --file tenants.json --jsonArray
```

(Each collection is under `data` in the backup file; split them per collection, or use MongoDB Compass to import.)

---

## Free-tier limits to know

- **Atlas M0:** 512 MB storage, shared CPU — far more than enough for hundreds of tenants.
- **Render free:** sleeps when idle, 512 MB RAM, rebuilds on each push.
- **Cloudflare Workers free:** 100k requests/day and unlimited static asset reads — plenty for this app.
- **Cloudinary free:** ~25 GB bandwidth/month if you use it for files.
