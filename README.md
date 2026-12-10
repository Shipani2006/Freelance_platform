# Freelance Marketplace Platform

A full-stack web platform that connects **clients** who need work done with skilled **freelancers**, covering the whole lifecycle: job posting → proposals → milestone contracts → escrow-style payments → messaging → reviews, plus an admin panel.

CS8611 Mini Project, Department of IT, Chennai Institute of Technology.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, React Router, Axios |
| Backend | Node.js, Express, JWT, bcrypt |
| Database | MySQL 8 |
| Payments | Payment gateway API (test mode) |

## Structure

```
client/                 React app (Vite)
  src/api/              Axios instance (adds JWT header)
  src/context/          AuthContext (login/register/logout/session)
  src/routes/           ProtectedRoute (auth + role guard)
  src/layouts/ components/ pages/ styles/
server/                 Express REST API
  src/config/           env + MySQL pool
  src/middleware/       authenticate / authorize (RBAC), errors, validation
  src/modules/<module>/ routes per module (auth, users, dashboard, jobs, proposals,
                        contracts, payments, messages, notifications, reviews, reports, admin)
  database/             schema.sql, seed.sql, init.js
docs/
```

## Getting started

Prerequisites: Node.js 20+, MySQL 8.

```bash
npm install                        # installs root, server and client (npm workspaces)
cp server/.env.example server/.env # then set DB_PASSWORD and JWT_SECRET
npm run db:init                    # creates database, tables and reference data
npm run dev                        # API on :5000, web app on :5173
```

Health check: http://localhost:5000/api/health

## Modules

1. User Authentication & Profile
2. Dashboard Management
3. Job Posting & Management
4. Search & Proposal
5. Contract & Milestone
6. Payment & Escrow
7. Messaging & Notification
8. Reviews & Ratings
9. Reports & Insights
10. System Administration

## Team

- Shipani (23IT157)
- V Keerthana (23IT173)

Supervisor: Dr. A R Kavitha, Professor & Head, Department of IT
