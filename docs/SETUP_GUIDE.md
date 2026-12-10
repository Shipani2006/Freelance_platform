# Setup Guide

This guide takes you from a fresh clone to a running FreelanceHub with demo data.

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 20 or newer (tested on 22) | `node -v` |
| npm | 9 or newer | `npm -v` |
| MySQL Server | 8.0 | `mysql --version` |
| Git | any | `git --version` |

The MySQL server must be running, and you need a MySQL user that can create databases (`root` works for local development).

## 2. Clone and install

```bash
git clone https://github.com/Shipani2006/Freelance_platform.git
cd Freelance_platform
git checkout shipani
npm install          # installs root, backend and frontend (npm workspaces)
```

## 3. Configure the backend

```bash
cp backend/.env.example backend/.env      # Windows PowerShell: Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env`:

| Key | What to set |
|---|---|
| `DB_HOST`, `DB_PORT` | Usually `localhost`, `3306` |
| `DB_USER`, `DB_PASSWORD` | Your MySQL user and password |
| `DB_NAME` | `freelance_marketplace` (the setup script creates it) |
| `JWT_SECRET` | A long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | `http://localhost:5173` |
| `SMTP_*` | Optional. When `SMTP_HOST` is empty, emails are printed to the backend console, including verification and reset links. |
| `RAZORPAY_*` | Optional. When empty, the **simulated test gateway** is used. See section 6. |

`backend/.env` is git-ignored. Never commit real credentials.

## 4. Create the database

```bash
npm run db:setup              # runs database/schema.sql, then database/seed.sql
npm run db:setup -- --no-seed # schema only, no demo data
```

**Warning:** `db:setup` drops and recreates the `freelance_marketplace` database.

## 5. Run

```bash
npm run dev
```

- Frontend: http://localhost:5173 (Vite proxies `/api`, `/uploads` and `/socket.io` to the backend)
- API: http://localhost:5000/api, health check at `/api/health`

On startup, the backend console reports whether MySQL is connected and which payment mode is active.

### Demo accounts (seed data)

All demo accounts use the password `Password@123`. Demo users are flagged `is_demo = 1` and use `@demo.freelancehub.test` emails, so they stay separate from real users.

| Role | Email |
|---|---|
| Admin | admin@demo.freelancehub.test |
| Client | arjun@demo.freelancehub.test, priya@…, rahul@… |
| Freelancer | divya@demo.freelancehub.test, karthik@…, sneha@…, vikram@…, ananya@… |

The login page also has one-click demo buttons.

## 6. Payments

| Mode | When | Behaviour |
|---|---|---|
| Razorpay test mode | `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set | Razorpay Checkout opens. The server verifies the HMAC signature **and** fetches the payment from Razorpay before marking it held. |
| Simulated | no Razorpay keys | A clearly labelled test panel. The server signs the result with a server-only secret, and the browser must still send it to `/payments/verify`, so the same verification path runs. |

For Razorpay webhooks, set `RAZORPAY_WEBHOOK_SECRET` and point the webhook to `POST /api/payments/webhook` (events: `payment.captured`, `payment.failed`, `refund.processed`).

> Funds are tracked as *held* in the platform's escrow-style ledger. This is **not** a regulated escrow service.

## 7. Tests

With the app running (`npm run dev`) and a freshly seeded database:

```bash
npm test
```

`backend/tests/e2e.test.js` calls the real API against MySQL. It covers auth, role-based access, profiles, jobs and search, proposals, contracts, milestones, payment verification (including forged signatures and replays), release, disputes and refunds, messaging, notifications, reviews, reports and admin actions. It creates uniquely named users, so you can run it repeatedly.

## 8. Production build

```bash
npm run build       # builds frontend/dist
npm start           # starts the API (serve frontend/dist with any static host or reverse proxy)
```

Set `NODE_ENV=production`, a strong `JWT_SECRET`, real SMTP settings and `CLIENT_URL` to your domain. In production the API refuses to start without `JWT_SECRET`, and stricter rate limits apply.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `MySQL: NOT connected` at startup, or 500 errors in the browser | Check `DB_USER` and `DB_PASSWORD` in `backend/.env`, make sure MySQL is running, then run `npm run db:setup`. |
| `ER_ACCESS_DENIED_ERROR` | Wrong MySQL credentials. |
| Port 5000 or 5173 in use | Change `PORT` in `backend/.env`, or stop the other process. |
| No verification email | Without SMTP, the link is printed in the backend console. |
| Uploads return 404 | Files live in `backend/uploads/`. Make sure the backend is running and the folder is writable. |
