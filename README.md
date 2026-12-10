# FreelanceHub: Freelance Marketplace Platform

A full-stack web platform that connects **clients** who need work done with skilled **freelancers**. It covers the whole lifecycle: job posting → proposals → milestone contracts → escrow-style payments → messaging → reviews → disputes, plus an admin panel.

CS8611 Mini Project, Department of Information Technology, Chennai Institute of Technology.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router 6, Tailwind CSS, Recharts, lucide-react, Axios, Socket.IO client, react-hot-toast |
| Backend | Node.js, Express 4, JWT, bcrypt, express-validator, Multer, Socket.IO, Nodemailer, PDFKit, Helmet, rate limiting |
| Database | MySQL 8 (32 tables, InnoDB, foreign keys, transactions) |
| Payments | Razorpay **test mode**, or a built-in simulated gateway. Both are verified on the server. |

## Features by module

1. **Authentication & profiles:** registration with roles, email verification, login, forgot/reset/change password, JWT sessions, RBAC. Client company profiles; freelancer profiles with skills, portfolio, education, certifications and verification documents.
2. **Dashboards:** role-specific statistics and charts, all computed from the database.
3. **Job posting:** drafts, publishing, editing, pause/close, skills, budgets, deadlines.
4. **Search & proposals:** job search and filters, freelancer search, proposals with attachments, shortlist/compare/reject/accept, daily proposal limit.
5. **Contracts & milestones:** the freelancer accepts the contract offer; milestones are capped at the agreed amount; start → submit deliverables → revision or approval.
6. **Payments (escrow-style):** gateway order → server verification (HMAC signature plus provider status check) → funds marked *held* → released on approval minus the platform fee, or refunded. Includes a double-entry style ledger, PDF receipts and CSV export.
7. **Messaging & notifications:** real-time chat over Socket.IO with attachments, read receipts, typing and presence; in-app and email notifications.
8. **Reviews & ratings:** two-way reviews after completion, four category ratings, automatic rating recalculation.
9. **Reports:** earnings/spending/platform reports over 3–24 months, with CSV and PDF export.
10. **Disputes:** raised on a milestone or contract with evidence uploads; the admin reviews and releases, refunds or rejects.
11. **Administration:** users (suspend/activate), verifications, categories, skills, job and review moderation, platform settings, activity logs.

> Funds are tracked as *held* in the platform's escrow-style ledger and are released or refunded through the payment provider. This is **not** a regulated escrow service.

## Quick start

```bash
npm install
cp backend/.env.example backend/.env   # set DB_PASSWORD and JWT_SECRET
npm run db:setup                       # creates the database, tables and demo data
npm run dev                            # API on :5000, web app on :5173
```

Open http://localhost:5173. The demo accounts (password `Password@123`) are listed in [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md).

| Command | Purpose |
|---|---|
| `npm run dev` | Backend (nodemon) and frontend (Vite) together |
| `npm run db:setup` | Recreate the database from `database/schema.sql` and `database/seed.sql` |
| `npm run build` | Production build of the frontend |
| `npm start` | Start the API |
| `npm test` | End-to-end API tests against the running app and MySQL |

## Project structure

```
backend/
  config/        env, MySQL pool and transaction helper
  middleware/    auth (JWT + roles), validation, uploads, rate limits, errors
  routes/        one router per module (mounted under /api)
  controllers/   request handlers
  models/        query helpers for users, freelancers, jobs
  services/      payment gateway, escrow, email, notifications, activity log, settings, stats
  sockets/       Socket.IO auth, presence, typing
  scripts/       db setup
  tests/         e2e.test.js
  uploads/       user files (git-ignored)
frontend/src/
  components/    ui kit, layout, charts, payments, common widgets
  context/       auth, socket, confirm dialog
  hooks/         useFetch, useQueryParams, useCatalog, useDebounce
  pages/         public, auth, client, freelancer, contracts, payments, messages, reviews, reports, disputes, admin, shared
  routes/        AppRoutes, ProtectedRoute (route guards)
  services/      API clients per module
database/        schema.sql (32 tables), seed.sql (demo data, flagged is_demo)
docs/            SETUP_GUIDE, API_DOCUMENTATION, DATABASE_DESIGN, ARCHITECTURE
```

## Security

- Passwords are hashed with bcrypt. JWT secrets, DB credentials and payment secrets live only in `backend/.env`.
- Every route checks the role and ownership on the server; the UI hides actions but never relies on that.
- Payments are marked successful only after server-side verification. Webhooks are HMAC-verified on the raw body.
- Parameterised SQL everywhere, validation on all inputs, Helmet, CORS restricted to `CLIENT_URL`, and rate limits on auth and the API.
- Uploads are type- and size-checked and stored under random names.
- Important actions are written to `activity_logs`.

## Documentation

- [Setup guide](docs/SETUP_GUIDE.md)
- [API documentation](docs/API_DOCUMENTATION.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md)

## Team

- Shipani (23IT157)
- V Keerthana (23IT173)

Supervisor: Dr. A R Kavitha, Professor & Head, Department of IT
