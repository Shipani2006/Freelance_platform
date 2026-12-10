# API Documentation

Base URL: `http://localhost:5000/api`. All bodies are JSON unless marked **multipart**.

## Conventions

**Response envelope**

```json
{ "success": true, "message": "Job published", "data": { }, "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }
```

Errors use `success: false`, a message and, for validation problems, `errors: [{ "field": "budgetMin", "message": "..." }]`.

| Status | Meaning |
|---|---|
| 400 | Validation failed (`errors[]` lists the fields), or a bad request such as an invalid payment signature or disallowed file type |
| 401 | Missing, invalid or expired token |
| 403 | Authenticated but not allowed (wrong role, not a party, suspended) |
| 404 | Not found |
| 409 | Conflict (duplicate email, proposal, review, order) |
| 422 | Business-rule failure (e.g. milestone exceeds the agreed amount, contract not active) |
| 429 | Rate limited |

**Authentication:** `Authorization: Bearer <JWT>`. Tokens are returned by `/auth/register` and `/auth/login`.
**Roles:** `client`, `freelancer`, `admin`. The tables below show the required role in the *Auth* column (`public` = no token, `any` = any logged-in user, `party` = a participant in the resource or an admin).
**Pagination:** `?page=1&limit=10` on list endpoints; `meta` describes the page.
**Uploads:** multipart field `files` (or `file`/`avatar` where noted). Allowed types are images, PDF, Office documents, text and zip. The size limit is `MAX_UPLOAD_MB`. Files are served from `/uploads/...`.

## Auth `/auth`

| Method | Path | Auth | Body / notes |
|---|---|---|---|
| POST | /register | public | `fullName, email, password, confirmPassword, role (client\|freelancer)`. Password ≥ 8 chars with upper, lower and digit. |
| POST | /login | public | `email, password`. Returns `{token, user}`. Suspended accounts get 403. |
| POST | /logout | any | Logs the logout. |
| GET | /me | any | Current user. |
| POST | /verify-email | public | `token` |
| POST | /resend-verification | any | |
| POST | /forgot-password | public | `email`. Always returns 200 (no account enumeration). |
| POST | /reset-password | public | `token, password, confirmPassword` |
| POST | /change-password | any | `currentPassword, newPassword, confirmPassword` |

## Profiles, catalog, dashboard

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /users/me/avatar | any | multipart `avatar` (image) |
| GET / PUT | /clients/me | client | `fullName, companyName, companyDescription, industry, location, phone, website` |
| GET | /clients/:id | public | Public client profile with jobs and reviews |
| GET | /freelancers | public | Search: `q, skills, categoryId, experience, minRate, maxRate, minRating, minProjects, availability, verified, sort, page` |
| GET / PUT | /freelancers/me | freelancer | `fullName, title, bio, hourlyRate, experienceLevel, yearsExperience, availability, location, skills[]` (1–20 ids) |
| POST / PUT / DELETE | /freelancers/me/portfolio[/:id] | freelancer | multipart `image`; `title, description, projectUrl` |
| POST / PUT / DELETE | /freelancers/me/education[/:id] | freelancer | `institution, degree, fieldOfStudy, startYear, endYear` |
| POST / PUT / DELETE | /freelancers/me/certifications[/:id] | freelancer | `name, issuer, issueDate, credentialUrl` |
| POST | /freelancers/me/verification | freelancer | multipart `document`; `documentType, notes` |
| GET | /freelancers/:id | public | Full public profile |
| GET | /categories, /skills | public | Active catalog |
| GET | /dashboard/public | public | Landing-page counts from the DB |
| GET | /dashboard | any | Role-specific statistics and charts |
| POST | /contact | public | `name, email, subject, message` |

## Jobs `/jobs`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | / | public | Filters: `q, categoryId, skills, budgetType, budgetMin, budgetMax, experienceLevel, postedWithin, sort (newest\|budget_high\|budget_low\|proposals)` |
| GET | /mine | client | `status` filter |
| GET | /:id | public | Drafts and removed jobs only for the owner or an admin |
| POST | / | client | `title (10–200), description (≥50), categoryId, experienceLevel, budgetType, budgetMin, budgetMax, deadline?, deliveryDays?, additionalRequirements?, skills[], publish` |
| PUT | /:id | client (owner) | Same fields |
| PATCH | /:id/status | client (owner) | `status: open\|paused\|closed\|cancelled` |
| DELETE | /:id | client (owner) | Only without proposals or contracts |

## Proposals `/proposals`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | / | freelancer | multipart; `jobId, coverLetter (≥50), bidAmount, deliveryDays, files`. Profile must be complete; daily limit from settings. |
| GET | /mine | freelancer | `status` filter |
| GET | /job/:jobId | client (owner) | `{job, proposals}` with `status, sort` |
| GET | /:id | party | |
| PUT | /:id | freelancer (owner) | While pending or shortlisted |
| PATCH | /:id/withdraw | freelancer | |
| PATCH | /:id/shortlist, /:id/reject | client | |
| POST | /:id/accept | client | `agreedAmount?, startDate?, endDate?, terms?`. Creates a **pending** contract. |

## Contracts and milestones

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /contracts | client, freelancer, admin | `status` filter |
| GET | /contracts/:id | party | Milestones, submissions, payments, disputes, history, summary and viewer permissions |
| POST | /contracts/:id/accept, /decline | freelancer | Pending → active / cancelled |
| POST | /contracts/:id/complete | client | All milestones must be settled |
| POST | /contracts/:id/cancel | party | Not while money is held |
| POST | /contracts/:id/milestones | client | `title, description?, amount, dueDate?, deliverables?`. The total may not exceed the agreed amount. |
| PUT / DELETE | /milestones/:id | client | Only before funding |
| POST | /milestones/:id/start | freelancer | Must be funded |
| POST | /milestones/:id/submit | freelancer | multipart `notes, files` |
| POST | /milestones/:id/request-revision | client | `feedback` |
| POST | /milestones/:id/approve | client | Releases the held payment |
| POST | /milestones/:id/cancel | client | Refunds a funded but unstarted milestone |

## Payments `/payments`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /config | any | `{mode: razorpay\|simulated, keyId, currency}`. No secrets. |
| POST | /orders | client | `milestoneId`. Creates a gateway order and a pending payment (amount, fee, freelancer amount). |
| POST | /verify | client | `orderId, paymentId, signature`. The server checks the HMAC and fetches the payment status, then marks it held and the milestone funded. Idempotent. |
| POST | /failed | client | `orderId, reason` |
| POST | /simulate-checkout | client | Simulated mode only. `orderId, outcome?`. Returns a server-signed result that must still go through `/verify`. |
| POST | /webhook | gateway | Raw body plus `X-Razorpay-Signature`. Handles `payment.captured`, `payment.failed`, `refund.processed`. |
| GET | / | any | Own payments (`status, contractId`), with `meta.summary` |
| GET | /:id | party | Payment and ledger rows |
| GET | /:id/receipt | party | PDF |
| GET | /transactions | any | Ledger; `format=csv` to download |

**Payment states:** `pending → held → release_pending → released`, or `held → refunded`, or `failed`.

## Messaging and notifications

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /conversations | any | With last message and unread count |
| GET | /conversations/unread-count | any | |
| POST | /conversations | any | `userId, contractId?, jobId?`. Client↔freelancer, or admin↔anyone. Reuses an existing conversation. |
| GET | /conversations/:id | participant | |
| GET | /conversations/:id/messages | participant | `before, limit` → `{messages, hasMore}` |
| POST | /conversations/:id/messages | participant | multipart `body, files` |
| PATCH | /conversations/:id/read | participant | |
| GET | /notifications | any | `unread=true` |
| GET | /notifications/unread-count | any | |
| PATCH | /notifications/read-all, /notifications/:id/read | any | |
| DELETE | /notifications/:id | any | |

**Socket.IO** (same origin, `auth: { token }`):

| Direction | Event | Payload |
|---|---|---|
| server → client | `message:new` | message (sent to every participant's private room) |
| server → client | `message:read` | `{conversationId, userId, readAt}` |
| server → client | `notification:new` | notification row |
| server → client | `presence:list` | ids of online users (on connect) |
| server → client | `presence:update` | `{userId, online}` |
| client → server | `typing` | `{conversationId}`; relayed to the other participants as `typing` |

## Reviews and reports

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /reviews | client, freelancer | `contractId, quality, communication, timeliness, professionalism (1–5), comment?`. Contract must be completed; one review per party. |
| GET | /reviews/mine | client, freelancer | `{reviews, breakdown, pending}` |
| GET | /reviews/user/:id | public | Visible reviews |
| GET | /reports | client, freelancer, admin | `months=3\|6\|12\|24`. Role-specific summary, series and rows. |
| GET | /reports/export | client, freelancer, admin | `format=csv\|pdf, months` |

## Disputes `/disputes`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | / | any | Own disputes, or all for admins. `status` (`active` = every open state). |
| POST | / | client, freelancer | multipart `contractId, milestoneId?, reason, description (≥20), files`. Sets the contract to disputed. |
| GET | /:id | party | Evidence, payment, history |
| POST | /:id/evidence | party | multipart `description, files` |
| PATCH | /:id/status | admin | `status: under_review\|awaiting_response, note?` |
| POST | /:id/resolve | admin | `resolution: release_to_freelancer\|refund_to_client\|no_action, notes`. Moves money in the same transaction. |
| POST | /:id/reject | admin | `notes` |

## Admin `/admin` (admin only)

| Method | Path | Notes |
|---|---|---|
| GET | /users | `q, role, status, page` |
| GET | /users/:id | Stats and recent activity |
| PATCH | /users/:id/status | `status: active\|suspended, reason` |
| GET | /verifications | `status` |
| PATCH | /verifications/:id | `decision: approve\|reject, notes` |
| GET / POST / PUT / DELETE | /categories[/:id] | `name, description, icon, isActive`. Delete is blocked while jobs use the category. |
| GET / POST / PUT / DELETE | /skills[/:id] | `name, categoryId, isActive`. Delete is blocked while in use. |
| GET | /jobs | `q, status, removed` |
| PATCH | /jobs/:id/moderate | `removed: boolean, reason` |
| GET | /reviews | `hidden, maxRating` |
| PATCH | /reviews/:id | `hidden: boolean, reason`. The rating is recalculated. |
| GET / PUT | /settings | `platform_fee_percent (0–50), min_job_budget, max_proposals_per_day` |
| GET | /logs | `q, action, userId, entityType, from, to`; `format=csv` |

## Health

`GET /api/health` → `{ data: { status: "ok", db: "connected" | "disconnected" } }`
