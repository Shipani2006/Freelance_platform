# Database Design

MySQL 8 (InnoDB, utf8mb4). Script: [`database/schema.sql`](../database/schema.sql) (32 tables) and
[`database/seed.sql`](../database/seed.sql) (reference data: categories, skills, settings) and the generated
[`database/demo_data.sql`](../database/demo_data.sql) (demo data, every demo user flagged `users.is_demo = 1`; see *Demo data* below).

## Entity relationships

```
users 1─1 client_profiles            users 1─1 freelancer_profiles
users 1─* freelancer_skills *─1 skills *─1 job_categories
users 1─* portfolio_projects | education | certifications | user_verifications
users(client) 1─* jobs *─1 job_categories
jobs 1─* job_skills *─1 skills        jobs 1─* job_attachments
jobs 1─* proposals *─1 users(freelancer)          proposals 1─* proposal_attachments
proposals 1─0..1 contracts            jobs 1─0..1 live contract
contracts 1─* milestones 1─* milestone_submissions 1─* submission_attachments
milestones 1─* payments (≤1 live)     payments 1─* transactions (ledger)   payments 1─0..1 refunds
contracts 1─* disputes 1─* dispute_evidence        disputes 0..1─* refunds
conversations 1─* conversation_participants *─1 users
conversations 1─* messages 1─* message_attachments ; conversations *─0..1 jobs / contracts
contracts 1─* reviews (≤1 per reviewer)            users 1─* notifications | activity_logs
platform_settings (key/value, updated_by → users)
```

## Tables

| # | Table | Purpose | Key constraints |
|---|---|---|---|
| 1 | users | accounts for all roles; hashed password, email-verify/reset token hashes, status | `UNIQUE(email)`, idx(role,status) |
| 2 | client_profiles | company info, client reputation | PK/FK user_id |
| 3 | freelancer_profiles | title, bio, rate, experience, availability, verification flag, reputation | PK/FK user_id, `CHECK(hourly_rate>=0)`, idx rate/rating |
| 4 | skills | skill catalogue (admin managed) | `UNIQUE(name)`, FK category |
| 5 | freelancer_skills | M:N freelancer ↔ skill | PK(freelancer_id, skill_id) |
| 6 | portfolio_projects | portfolio items with optional image | FK freelancer |
| 7 | education | degrees | `CHECK(end_year>=start_year)` |
| 8 | certifications | certificates | FK freelancer |
| 9 | job_categories | categories (admin managed) | `UNIQUE(name)` |
| 10 | jobs | job postings and lifecycle status | FULLTEXT(title, description), idx(status, created_at), `CHECK(budget_max>=budget_min)` |
| 11 | job_skills | M:N job ↔ skill | PK(job_id, skill_id) |
| 12 | job_attachments | job brief files | FK job (cascade) |
| 13 | proposals | bids | `UNIQUE(job_id, freelancer_id, active_key)` where `active_key` is a generated column that is NULL for withdrawn/rejected, so only one **active** proposal per freelancer per job |
| 14 | proposal_attachments | proposal files | FK proposal |
| 15 | contracts | agreement created from accepted proposal | `UNIQUE(contract_number)`, `UNIQUE(proposal_id)`, `UNIQUE(active_job_key)` → one live contract per job |
| 16 | milestones | staged work with amount, due date, status workflow | `CHECK(amount>0)`, idx(status, due_date) |
| 17 | milestone_submissions | deliverable submissions and client feedback (full revision history) | FK milestone |
| 18 | submission_attachments | deliverable files | FK submission |
| 19 | payments | milestone funding: amount, fee, freelancer share, gateway ids, status | `UNIQUE(gateway_order_id)`, `UNIQUE(gateway_payment_id)`, `UNIQUE(live_milestone_key)` → no duplicate live payment per milestone |
| 20 | transactions | double-sided ledger (deposit, escrow hold, release, fee, refund) | `UNIQUE(transaction_ref)` |
| 21 | refunds | refunds tied to payment and optionally a dispute | `UNIQUE(payment_id)` |
| 22 | conversations | chat threads linked to job/contract | idx(last_message_at) |
| 23 | conversation_participants | membership + `last_read_at` for unread counts | PK(conversation_id, user_id) |
| 24 | messages | chat messages, `read_at` for receipts | idx(conversation_id, created_at) |
| 25 | message_attachments | files/images in chat | FK message |
| 26 | notifications | in-app notifications | idx(user_id, is_read, created_at) |
| 27 | reviews | two-way 4-category ratings | `UNIQUE(contract_id, reviewer_id)`, `CHECK` ratings 1–5 |
| 28 | disputes | disputes with resolution | idx(status) |
| 29 | dispute_evidence | evidence text/files from both parties | FK dispute |
| 30 | platform_settings | fee %, currency, limits | PK setting_key |
| 31 | user_verifications | freelancer verification requests | idx(status) |
| 32 | activity_logs | audit trail incl. every admin decision | idx(action), idx(entity) |

## Money

All amounts are `DECIMAL(12,2)`. On funding a milestone of amount *A* with platform fee *p%*:
`platform_fee = round(A·p/100, 2)`, `freelancer_amount = A − platform_fee`. Ledger rows written:

| Event | Rows in `transactions` |
|---|---|
| Funding verified | client `deposit` debit A · platform `escrow_hold` credit A |
| Release | freelancer `release` credit freelancer_amount · platform `platform_fee` credit fee |
| Refund | client `refund` credit A |

## Transactions (DB)

Critical multi-row operations run inside `withTransaction()` with row locks (`SELECT … FOR UPDATE`):
accepting a proposal (contract + proposal + job), contract acceptance (contract, job, other proposals), payment
verification (payment, milestone, ledger), milestone approval + release, refunds, dispute resolution, review +
reputation update.

## Demo data

`database/demo_data.sql` is **generated** by [`backend/scripts/demoData.js`](../backend/scripts/demoData.js); do not edit it by hand.
`npm run db:setup` regenerates and loads it (`node backend/scripts/demoData.js` only writes the file).

* **Deterministic** – fixed pseudo-random seed, so every run produces the same rows and ids.
* **Always fresh** – timestamps are written as `@now - INTERVAL n MINUTE` (and `@today ± n DAY` for dates), so whenever it is
  loaded the data spans the last 12 months up to "a few hours ago". Reference numbers (`CTR-`, `RCPT-`, `TXN-`) embed the date
  computed at load time.
* **Consistent with the app's own rules**
  * one live payment per funded milestone; fee = `platform_fee_percent` (10 %) of the amount, `freelancer_amount = amount - fee`;
  * ledger rows exactly as `escrowService.js` writes them: `deposit` (client, debit) + `escrow_hold` (platform) when funded,
    `release` (freelancer) + `platform_fee` (platform) when approved, `refund` (client) plus a `refunds` row when refunded;
    `failed` / `pending` checkout attempts have no ledger rows;
  * milestone ↔ payment status: funded / in_progress / submitted / revision_requested ↔ `held`, released ↔ `released`,
    refunded ↔ `refunded` (the transient `approved` milestone status is not used because approval releases in the same transaction);
  * open disputes put the contract in `disputed`; reviews only exist on completed contracts;
  * `jobs.proposals_count`, `rating_avg` / `rating_count` (visible reviews only, rounded to 2 dp) and `completed_projects`
    are computed the same way the app recomputes them.

Approximate volume: 47 users (1 admin, 14 clients, 32 freelancers incl. one suspended client, one suspended freelancer and two
just-registered users), 75 jobs in every status, ~240 proposals, 43 contracts (pending, active, disputed, completed, cancelled),
~100 milestones/payments, ~330 ledger rows, 44 reviews (one hidden by moderation), 6 disputes (open, under review, awaiting
response, resolved-refund, resolved-release, rejected), ~550 messages in ~50 conversations, ~1,350 notifications and activity logs.

Remove all demo data from a database that also holds real users: `DELETE FROM users WHERE is_demo = 1;` (most rows cascade;
contracts/payments reference users without cascade, so on a mixed database prefer `npm run db:setup -- --no-seed`).
