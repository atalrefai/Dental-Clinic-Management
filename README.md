# DCMS — Dental Clinic Management System

Enterprise-grade dental clinic platform built for **UAE clinics**. Covers EMR, scheduling, 3D clinical charting, billing, DOH Shafafiya insurance claims, inventory, HR, payroll, and audit — with a bilingual **English / Arabic** interface and AED billing.

**Repository:** [github.com/atalrefai/Dental-Clinic-Management](https://github.com/atalrefai/Dental-Clinic-Management)

---

## Features

| Module | Highlights |
|--------|------------|
| **Dashboard** | KPIs, revenue charts, low-stock alerts, period comparison, customizable widgets per role |
| **Patients** | CRUD, search, family linking, Emirates ID scan metadata, unified patient timeline |
| **Appointments** | Day/week calendar, dentist availability, conflict detection, treatment chairs, waitlist, reminders |
| **Doctors schedule** | Weekly schedules, leave management, week/month views |
| **Treatments** | Interactive **3D dental arch** (Three.js), tooth/surface selection, phases, templates, prescriptions, consent, treatment plans, bill-from-treatments |
| **Invoices** | Draft → issued → partial → paid workflow, line items, payments, bulk approve/issue |
| **Insurance claims** | Claim CRUD, DOH validation, Shafafiya XML export, printable claim packs |
| **Inventory** | Stock items, adjustments, purchase orders, stock movement history |
| **Suppliers** | Supplier CRUD linked to inventory |
| **HR portal** (`/hr`) | Employee self-service: profile, leave, attendance, documents |
| **Employees** (`/employees`) | Admin HR: org structure, users, page access, leave/attendance/documents |
| **Payroll** | Payroll generation and payment marking |
| **Reports** | Operations, invoices, appointments, claims, inventory (CSV / print) |
| **Audit log** | Append-only audit trail for logins, CRUD, status changes, payments, file downloads |
| **Notifications** | Email via Resend (optional), delivery log, test send, retry |
| **Setup** | DB migration, JSON backup/restore, clinic profile, DOH settings, branding, lookup tables |
| **First-time install** | Web wizard at `/install` — database connection, schema creation, admin account |
| **In-app help** | Contextual bilingual help panels on every major page |
| **Security** | Auth on all APIs, CSRF, session rotation, rate limits, password policy, security headers |

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router) (file-based routing) |
| UI | React 19, Tailwind CSS 4, Radix UI, shadcn-style components |
| Data | TanStack Query 5 + typed server functions (`createServerFn`) |
| Validation | Zod + React Hook Form |
| Database | **MySQL 8.0** via `mysql2` connection pool |
| Auth | Cookie sessions (`dcms_sid`), scrypt passwords, CSRF, rate limiting, session rotation |
| 3D chart | Three.js + `@react-three/fiber` + `@react-three/drei` |
| Charts | Recharts |
| Build | Vite 8 + Nitro (Cloudflare Workers default) |
| Email | [Resend](https://resend.com) HTTP API (optional) |
| Testing | Playwright (E2E) |

---

## Quick start

### 1. Configure environment

Copy the example file and set a **strong** MySQL password (required for Docker Compose):

```bash
cp .env.example .env
```

Edit `.env`:

```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your-strong-password   # required — no weak defaults
MYSQL_DATABASE=clinic
AUTH_SESSION_DAYS=14
```

Generate a password:

```bash
openssl rand -base64 24
```

### 2. MySQL (Docker — recommended)

Start only the database for local development:

```bash
docker compose up -d mysql
```

MySQL 8 listens on **`127.0.0.1:3306`** only (not exposed to the public network). The root password is taken from `MYSQL_PASSWORD` in `.env`.

### 3. Install dependencies

```bash
npm install    # or: bun install
```

### 4. Run the app

```bash
npm run dev    # or: bun run dev
```

Open the URL printed in the terminal. Port depends on environment:

| Environment | Typical URL |
|-------------|-------------|
| Local Vite | `http://localhost:5173` |
| Docker full stack | `http://localhost:3000` |

> If `.env` is missing, the install wizard can still create it. For Docker Compose, set `MYSQL_PASSWORD` in `.env` **before** `docker compose up`.

### 5. First-time setup (install wizard)

On the **first launch**, the app redirects automatically to **`/install`**.

1. Enter your **MySQL connection settings** (host, port, username, password, database name)
2. Click **Test connection** (optional) — verifies connectivity and creates the database if missing
3. Set a **strong administrator password** (username is fixed as `admin`)
4. Click **Install & create database**

**Admin password requirements:**

- At least **10 characters**
- Uppercase + lowercase + number + special character
- Must not be a common/weak password

The wizard will:

- Save connection settings to `.env`
- Create all database tables (full schema migration)
- Create the admin user (`admin` + your chosen password)
- Seed default lookup data (roles, specialties, diagnoses, etc.)
- Redirect you to **Sign in** (`/login`)

After installation, sign in with `admin` and the password you chose. The install endpoints are then **locked** and cannot be reused.

### 6. Optional email notifications (Resend)

```env
RESEND_API_KEY=
NOTIFY_EMAIL_FROM=          # e.g. "DCMS <alerts@clinic.com>"
NOTIFY_EMAIL_TO=            # comma-separated default recipients
```

---

## Docker (full stack)

Ensure `.env` exists with a strong `MYSQL_PASSWORD`, then:

```bash
docker compose up -d
```

| Service | Port | Notes |
|---------|------|-------|
| `mysql` | `127.0.0.1:3306` | Bound to localhost only; volume `dcms_mysql_data` |
| `app` | `3000` | Node 20 Alpine, runs `.output/server/index.mjs` |

The `app` service sets `MYSQL_HOST=mysql` automatically and reads secrets from `.env`. Compose **fails** if `MYSQL_PASSWORD` is unset.

**First visit:** open `http://localhost:3000` → complete the install wizard at `/install` (database host is pre-filled as `mysql` from Compose).

---

## Security

DCMS is hardened for clinic / PHI workloads. Summary of protections:

| Area | Behavior |
|------|----------|
| **API auth** | Every sensitive server function requires a logged-in user (`requireUser`); role checks on payroll, HR, setup, backups |
| **CSRF** | Mutating RPCs and export routes verify Origin/Referer against the request host |
| **Sessions** | `httpOnly` + `SameSite=strict` cookies; prior sessions invalidated on login, password reset, and account deactivation |
| **Passwords** | scrypt hashing; policy min 10 chars with complexity; random passwords on admin reset |
| **Rate limits** | Login (10 / 15 min per IP); install probing (8 / 15 min per IP) |
| **Install lock** | After setup, install RPCs return `FORBIDDEN` |
| **File uploads** | MIME allowlists for treatment files, HR docs, and branding logos (no SVG logos) |
| **IDOR** | Treatment file access scoped by role / treating dentist; employee docs by ownership |
| **PII** | Non-admin `listEmployees` returns a reduced column set (no salary/bank/passport fields) |
| **Headers** | CSP, HSTS (production), `X-Frame-Options`, `nosniff`, `Referrer-Policy` via `src/server.ts` and `public/_headers` |
| **Docker** | MySQL bound to `127.0.0.1`; password required via `.env` |

### Production checklist

1. Set a unique strong `MYSQL_PASSWORD` (never commit `.env`)
2. Serve the app behind **HTTPS**
3. Prefer Cloudflare / reverse-proxy rate limiting for multi-instance deploys
4. Restrict who can reach port 3000 (firewall / private network)
5. Store database backups securely (export JSON contains PHI and password hashes)

---

## Project structure

```
src/
├── routes/                    # Pages and API handlers (TanStack file routing)
│   ├── _app.*.tsx             # Authenticated app pages
│   ├── install.tsx            # First-time setup wizard (public)
│   ├── login.tsx              # Public login
│   └── api.*.ts               # CSV/XML export endpoints (auth + same-origin)
├── components/
│   ├── AppShell.tsx           # Sidebar layout shell
│   ├── dental/                # 3D tooth chart (Three.js)
│   ├── dashboard/             # Widgets, charts, alerts
│   ├── hr/                    # HR admin tabs
│   ├── help/                  # In-app help panels
│   └── ui/                    # Radix / shadcn primitives
├── lib/
│   ├── dcms.functions.ts      # Main server-function barrel (client import surface)
│   ├── functions/             # Modular server functions (auth, billing, install, …)
│   ├── install.server.ts      # First-time install logic
│   ├── env.server.ts          # .env read/write during install
│   ├── schema.server.ts       # MySQL schema source of truth + migrations
│   ├── mysql.server.ts        # Connection pool (server-only)
│   ├── auth.server.ts         # Sessions, CSRF, rate limits, audit logging
│   ├── password-utils.ts      # Password generation + policy
│   ├── upload-policy.ts       # Shared MIME allowlists for uploads
│   ├── safe-redirect.ts       # Open-redirect safe path checks
│   ├── route-guard.server.ts  # Route-level page access enforcement
│   ├── backup.server.ts       # JSON backup / restore
│   ├── claims/                # DOH Shafafiya XML export
│   ├── help/                  # Bilingual help content per page
│   ├── page-access.ts         # Role × page access matrix
│   ├── translations.ts        # EN / AR strings
│   └── i18n.tsx               # Language context + RTL
├── hooks/                     # Dashboard layout, mobile detection
├── server.ts                  # SSR entry + security headers
└── routeTree.gen.ts           # Auto-generated — do not edit
public/
└── _headers                   # Cloudflare Pages security headers
docs/
└── mysql-schema.sql           # Synced from schema.server.ts
scripts/
└── sync-schema-doc.ts
tests/e2e/                     # Playwright end-to-end tests
```

---

## Routes

| URL | Page |
|-----|------|
| `/` | Redirects to `/install` if not set up, otherwise `/dashboard` |
| `/install` | First-time setup wizard (database + admin account) |
| `/login` | Login |
| `/dashboard` | Dashboard |
| `/patients` | Patient list |
| `/patients/:id` | Patient profile (timeline, family, treatments, invoices, claims) |
| `/appointments` | Appointment scheduler |
| `/doctors-schedule` | Dentist schedules and leave |
| `/treatments` | 3D clinical chart and treatment records |
| `/invoices` | Invoice list |
| `/invoices/:id` | Invoice detail |
| `/claims` | Insurance claims |
| `/claims/pack/:id` | Printable claim pack |
| `/inventory` | Stock management |
| `/suppliers` | Suppliers |
| `/hr` | Employee self-service portal |
| `/employees` | Admin HR management |
| `/users` | Redirects to `/employees?tab=users` |
| `/payroll` | Payroll |
| `/reports` | Reports |
| `/audit` | Audit log (admin) |
| `/notifications` | Email delivery log (admin) |
| `/setup` | System setup (admin) — backup, branding, lookups, re-migration |

**API endpoints** (session + same-origin required):

| URL | Purpose | Roles |
|-----|---------|-------|
| `/api/claims/export-xml` | DOH Shafafiya XML download | admin, accountant, receptionist |
| `/api/audit/export` | Audit log CSV export | admin |
| `/api/notifications/export` | Notification log CSV export | admin |

---

## Roles and access

Five system roles: `admin`, `dentist`, `receptionist`, `accountant`, `inventory`.

| Role | Default access |
|------|----------------|
| `admin` | Full system including Setup, Audit, Notifications, Employees |
| `dentist` | Treatments, doctors schedule, inventory |
| `receptionist` | Patients, appointments, treatments, invoices, claims |
| `accountant` | Invoices, claims, payroll |
| `inventory` | Inventory, suppliers |

Page access is enforced at the **route level** and on **server functions** (not just the sidebar). Unauthorized users are redirected to the dashboard. Customize per role in **Employees → Pages Access**.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build → `.output/` |
| `npm run build:dev` | Development-mode build |
| `npm run preview` | Preview production build |
| `npm run lint` | ESLint |
| `npm run format` | Prettier format |
| `npm run test:e2e` | Playwright E2E tests |
| `npm run sync:schema` | Regenerate `docs/mysql-schema.sql` from code |

Both **npm** and **bun** are supported (`package-lock.json` and `bun.lock` are present).

---

## Database

### First-time install (recommended)

Use the **install wizard** at `/install` on first launch. It creates the database (if needed), runs the full migration, and creates the `admin` user with your chosen password.

### In-app migration (after install)

Go to **Setup** (`/setup`) → **Run migration** to apply schema updates on an existing installation. Requires an **admin** session. Safe to run multiple times (idempotent).

### Manual bootstrap

```bash
mysql -u root -p -e "CREATE DATABASE clinic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p clinic < docs/mysql-schema.sql
```

Then create an admin user via the install wizard or **Setup** migration (admin password is required — there is no default `admin123`).

Schema changes are authored in `src/lib/schema.server.ts`. After editing, run `npm run sync:schema` to update `docs/mysql-schema.sql`.

---

## Backup and restore

From **Setup → Database** (admin only):

- **Download backup** — JSON snapshot of all tables (BLOBs encoded as base64)
- **Restore backup** — replaces all data (requires typing `RESTORE BACKUP`)
- **Schema SQL** — export current `CREATE TABLE` statements

Treat backup files as **highly sensitive** (PHI + password hashes). Store encrypted and limit access.

---

## E2E tests

Playwright tests live in `tests/e2e/`:

| Spec | What it verifies |
|------|------------------|
| `appointment-conflict.spec.ts` | Overlapping dentist bookings rejected with `APPT_CONFLICT` |
| `claim-pack.spec.ts` | `/claims/pack/:id` renders printable pack |
| `csrf-session.spec.ts` | Mutations require same-origin; expired sessions rejected |
| `invoices-bulk.spec.ts` | Bulk invoice approve/issue writes audit rows |
| `notifications.spec.ts` | Test notification creates expected log entries |

**Prerequisites:** Dev server running against MySQL with schema migrated and an admin user created via the install wizard.

```bash
npx playwright install
npm run test:e2e
```

Optional env vars:

```env
E2E_BASE_URL=http://localhost:5173
E2E_USER=admin
E2E_PASS=your-admin-password
```

See `tests/e2e/README.md` for details.

---

## Architecture

### First-time install flow

1. `getInstallStatusFn` checks whether MySQL is configured and the schema + admin user exist
2. If not installed → all routes redirect to `/install` (except the wizard itself)
3. User submits DB credentials + admin password → rate-limited, CSRF-checked, password policy enforced → saved to `.env`, pool reset, `initSchema({ adminPassword })` runs
4. After success → redirect to `/login`; install RPCs refuse further calls

Install-related server code: `src/lib/install.server.ts`, `src/lib/env.server.ts`, `src/lib/functions/install.functions.ts`.

### Server functions

The backend API is built with TanStack Start `createServerFn` — typed RPC calls from the client via `useServerFn()`. Modules live in `src/lib/functions/` and are re-exported through `src/lib/dcms.functions.ts`.

- **Reads** call `requireUser()` (and often role lists)
- **Mutations** call `assertSameOrigin()` + `requireUser()`
- UI route guards alone are **not** sufficient — server functions enforce auth independently

### Session auth

- Cookie: `dcms_sid` → `sessions` table
- Duration: `AUTH_SESSION_DAYS` (1–90, default 14)
- Flags: `httpOnly`, `sameSite: strict`, `secure` in production
- On login: all previous sessions for that user are deleted (session rotation)
- On password reset or deactivate: all sessions for that user are deleted

### Route guard

`_app.tsx` runs `checkAppRouteAccess` on every authenticated route. Forbidden → `/dashboard?denied=<pageKey>`; unauthenticated → `/login?redirect=...` (open redirects blocked). Uninstalled app → `/install`.

### Server-only modules

Files ending in `.server.ts` (`mysql`, `auth`, `schema`, `backup`, `notify`, `install`, etc.) must never be imported from client components. Vite `importProtection` blocks accidental client imports.

### Deployment targets

- **Cloudflare Workers** — default Nitro target (`cloudflare-module` preset); see `public/_headers`
- **Docker** — Node 20 Alpine running the Nitro build output on port 3000

Set `MYSQL_*` (and optional `RESEND_*` / `NOTIFY_*`) env vars in your hosting environment, or complete the install wizard on first deploy. Always use HTTPS in production.

---

## License

Private — all rights reserved.
