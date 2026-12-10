# Architecture

## Overview

```
┌──────────────────────────┐   HTTPS (REST, JSON)    ┌───────────────────────────────┐      ┌──────────────┐
│  React SPA (Vite)        │ ──────────────────────▶ │  Express API  (/api/*)        │ ───▶ │  MySQL 8     │
│  Tailwind · Router ·     │                         │  routes → controllers →       │      │  32 tables   │
│  Context · Recharts      │ ◀────────────────────── │  services → models (SQL)      │ ◀─── │              │
│                          │   Socket.IO (WebSocket) │  Socket.IO server (JWT auth)  │      └──────────────┘
└──────────────────────────┘ ◀─────────────────────▶ │  Multer uploads  · Nodemailer │
                                                     │  Razorpay (test) / simulated  │ ───▶ Razorpay API
                                                     └───────────────────────────────┘ ◀─── signed webhooks
```

* **Frontend** – React 18 single-page app. `AuthContext` holds the logged-in user and JWT, `SocketContext` holds the
  Socket.IO connection, unread counts and presence. All data comes from the API through `services/*.js` (Axios).
* **Backend** – Express REST API, layered:
  * `routes/` – URL → middleware chain (auth, role check, upload, validation) → controller
  * `controllers/` – read the request, call models/services, send a consistent JSON response
  * `services/` – business workflows that touch several tables or external systems (contract creation, payment
    gateway, escrow ledger, notifications, email, reputation, activity log, reports)
  * `models/` – parameterised SQL for one entity each (no ORM; `mysql2` prepared statements)
  * `middleware/` – JWT authentication, RBAC, validation (`express-validator`), uploads (`multer`), rate limiting, errors
  * `sockets/` – Socket.IO server: JWT handshake, per-user rooms, presence
* **Database** – MySQL 8, normalised schema (`database/schema.sql`), reference + demo data (`database/seed.sql`).

## Response format

```json
{ "success": true,  "message": "Job created", "data": { ... }, "meta": { "page": 1, "limit": 10, "total": 42 } }
{ "success": false, "message": "Validation failed", "errors": [ { "field": "email", "message": "Invalid email" } ] }
```

## Roles and access

| Role | Can |
|---|---|
| client | profile, post/manage own jobs, view/shortlist/reject/accept proposals on own jobs, contracts as client, milestones, fund/approve/release, reviews, disputes, spending reports |
| freelancer | profile/portfolio/education/certifications, verification request, search jobs, proposals, accept contracts, start/submit milestones, earnings, reviews, disputes |
| admin | everything under `/api/admin`: users, verification, categories, skills, job moderation, contracts, payments, settings, disputes, review moderation, reports, activity logs |

Every endpoint that touches a resource also checks **ownership** (e.g. only the job's client can edit it, only
contract parties can read a contract), not only the role.

## Core workflows

### Job → proposal → contract

```
client creates job (draft) ─publish─▶ open ──▶ freelancers submit proposals (one active proposal per freelancer)
client: viewed / shortlisted / rejected ──accept one──▶ contract created (status pending, awaiting freelancer)
freelancer accepts contract ──▶ contract active, job in_progress, other open proposals rejected (+ notifications)
freelancer declines        ──▶ contract cancelled, proposal rejected, job stays open
```

### Milestones and escrow-style payments

```
pending ──fund (gateway order → backend signature verification)──▶ funded   [payment: held]
funded  ──freelancer starts──▶ in_progress ──submits deliverables──▶ submitted
submitted ──client requests revision──▶ revision_requested ──resubmit──▶ submitted
submitted ──client approves──▶ approved ──▶ released                    [payment: release_pending → released]
funded/in_progress ──admin dispute decision──▶ refunded                 [payment: refunded]
all milestones released/refunded ──▶ contract completed, job completed ──▶ two-way reviews unlocked
```

> **Escrow disclaimer.** The platform records *escrow-style* holding in its own ledger (`payments`,
> `transactions`). With Razorpay test mode the money is captured by the platform's gateway account; "release" is
> recorded in the ledger (a real payout would need a payouts product such as RazorpayX/Route). This is **not** a
> regulated escrow service. When no gateway keys are configured the app runs a clearly labelled **simulated gateway**
> where the backend itself plays the role of the provider and signs the result, so the same verification code path
> is exercised.

### Payment verification (never trust the browser)

1. `POST /api/payments/orders` – backend validates the milestone, calculates the fee, creates a gateway order and a
   `payments` row (`pending`). An existing pending order for the same milestone is reused (duplicate prevention; a
   unique generated column also blocks two live payments for one milestone).
2. Browser runs Razorpay Checkout (or the simulated checkout).
3. `POST /api/payments/verify` – backend recomputes `HMAC_SHA256(order_id|payment_id, key_secret)` and compares in
   constant time. Only then: payment `held`, ledger rows written, milestone `funded` – all in one DB transaction.
4. `POST /api/payments/webhook` – Razorpay webhooks are verified with `X-Razorpay-Signature` against the raw body
   and processed idempotently (captured / failed / refund processed).

### Disputes

Party raises a dispute on a contract (optional milestone) with reason + evidence → contract `disputed`, other party
notified and can upload evidence → admin moves it to `under_review` / `awaiting_response` → admin resolves with
`release_to_freelancer`, `refund_to_client` or `no_action` (or rejects) → payment workflow runs, both parties are
notified, decision written to `activity_logs`.

## Real-time

Socket.IO shares the HTTP server. The client connects with `auth: { token }`; the server verifies the JWT and joins
the socket to room `user:<id>`. Events:

| Event (server → client) | Payload |
|---|---|
| `message:new` | message with attachments and `conversation_id` |
| `message:read` | `{ conversationId, readerId, readAt }` |
| `notification:new` | notification row |
| `presence:update` | `{ userId, online }` |
| `presence:list` | array of online user ids (on connect) |
| `typing` | `{ conversationId, userId }` (client → server → other participant) |

Messages are sent over REST (so attachments go through Multer and validation) and fanned out over sockets.

## Security

* bcrypt password hashing (`bcryptjs`, cost 10), JWT (HS256) with expiry; suspended users are rejected on every request.
* Email-verification and password-reset tokens are random 32-byte values stored only as SHA-256 hashes, with expiry.
* `helmet` headers, CORS restricted to `CLIENT_URL`, `express-rate-limit` (stricter on `/api/auth`).
* All SQL uses placeholders; dynamic `ORDER BY` columns come from whitelists.
* `express-validator` on every write endpoint; React escapes output (no `dangerouslySetInnerHTML`).
* Multer: per-purpose MIME + extension whitelist, size limits, random file names, stored outside the source tree.
* Secrets only in `backend/.env` (gitignored). The frontend only ever sees the Razorpay *key id*.

## Folder structure

```
freelance-marketplace-platform/
├── backend/
│   ├── config/        env.js, db.js
│   ├── controllers/   one per resource
│   ├── middleware/    auth.js, validate.js, upload.js, rateLimit.js, errorHandler.js
│   ├── models/        SQL per entity
│   ├── routes/        one router per resource + index.js
│   ├── services/      payment, escrow, contract, notification, email, activity, reputation, report
│   ├── sockets/       index.js (Socket.IO)
│   ├── utils/         ApiError, asyncHandler, jwt, response, pagination, tokens, csv
│   ├── uploads/       user files (gitignored)
│   ├── tests/         end-to-end API test script
│   ├── app.js, server.js
├── frontend/
│   └── src/ components/ pages/ layouts/ hooks/ context/ services/ utils/ assets/ routes/ App.jsx main.jsx
├── database/          schema.sql, seed.sql
├── docs/              ARCHITECTURE.md, DATABASE_DESIGN.md, API_DOCUMENTATION.md, SETUP_GUIDE.md
├── .env.example
└── README.md
```
