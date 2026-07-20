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
| **Audit log** | Append-only audit trail for logins, CRUD, status changes, payments |
| **Notifications** | Email via Resend (optional), delivery log, test send, retry |
| **Setup** | DB migration, JSON backup/restore, clinic profile, DOH settings, branding, lookup tables |
| **In-app help** | Contextual bilingual help panels on every major page |

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router) (file-based routing) |
| UI | React 19, Tailwind CSS 4, Radix UI, shadcn-style components |
| Data | TanStack Query 5 + typed server functions (`createServerFn`) |
| Validation | Zod + React Hook Form |
| Database | **MySQL 8.0** via `mysql2` connection pool |
| Auth | Cookie sessions (`dcms_sid`), scrypt passwords, same-origin CSRF checks |
| 3D chart | Three.js + `@react-three/fiber` + `@react-three/drei` |
| Charts | Recharts |
| Build | Vite 8 + Nitro (Cloudflare Workers default) |
| Email | [Resend](https://resend.com) HTTP API (optional) |
| Testing | Playwright (E2E) |

---

## Quick start

### 1. MySQL (Docker — recommended)

Start only the database for local development:

```bash
docker compose up -d mysql
```

This starts MySQL 8 on port `3306` with database `clinic` and root password `root`.

### 2. Environment

```bash
cp .env.example .env
```

Default values work with Docker Compose:

```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=root
MYSQL_DATABASE=clinic
AUTH_SESSION_DAYS=14
```

Optional email notifications (Resend):

```env
RESEND_API_KEY=
NOTIFY_EMAIL_FROM=          # e.g. "DCMS <alerts@clinic.com>"
NOTIFY_EMAIL_TO=            # comma-separated default recipients
```

### 3. Install and run

```bash
npm install    # or: bun install
npm run dev    # or: bun run dev
```

Open the URL printed in the terminal. Port depends on environment:

| Environment | Typical URL |
|-------------|-------------|
| Local Vite | `http://localhost:5173` |
| Lovable / sandbox | `http://localhost:8080` |
| Docker full stack | `http://localhost:3000` |

### 4. First login

1. Go to **Setup** (`/setup`) and click **Run migration**
2. Sign in with default credentials: `admin` / `admin123`
3. Change the admin password from **Employees → Users**
4. Default password when resetting a user: `123@Pass`

---

## Docker (full stack)

Run both MySQL and the production-built app:

```bash
docker compose up -d
```

| Service | Port | Notes |
|---------|------|-------|
| `mysql` | 3306 | Persistent volume `dcms_mysql_data` |
| `app` | 3000 | Node 20 Alpine, runs `.output/server/index.mjs` |

The `app` service sets `MYSQL_HOST=mysql` automatically and reads secrets from `.env`.

---

## Project structure

```
src/
├── routes/                    # Pages and API handlers (TanStack file routing)
│   ├── _app.*.tsx             # Authenticated app pages
│   ├── login.tsx              # Public login
│   └── api.*.ts               # CSV/XML export endpoints
├── components/
│   ├── AppShell.tsx           # Sidebar layout shell
│   ├── dental/                # 3D tooth chart (Three.js)
│   ├── dashboard/             # Widgets, charts, alerts
│   ├── hr/                    # HR admin tabs
│   ├── help/                  # In-app help panels
│   └── ui/                    # Radix / shadcn primitives
├── lib/
│   ├── dcms.functions.ts      # Main server-function barrel (client import surface)
│   ├── functions/             # Modular server functions (auth, billing, …)
│   ├── schema.server.ts       # MySQL schema source of truth + migrations
│   ├── mysql.server.ts        # Connection pool (server-only)
│   ├── auth.server.ts         # Sessions, CSRF, audit logging
│   ├── route-guard.server.ts  # Route-level page access enforcement
│   ├── backup.server.ts       # JSON backup / restore
│   ├── claims/                # DOH Shafafiya XML export
│   ├── help/                  # Bilingual help content per page
│   ├── page-access.ts         # Role × page access matrix
│   ├── translations.ts        # EN / AR strings
│   └── i18n.tsx               # Language context + RTL
├── hooks/                     # Dashboard layout, mobile detection
├── server.ts                  # Custom SSR entry (error wrapper → Nitro)
└── routeTree.gen.ts           # Auto-generated — do not edit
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
| `/` | Redirects to `/dashboard` |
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
| `/setup` | System setup (admin) |

**API endpoints:**

| URL | Purpose |
|-----|---------|
| `/api/claims/export-xml` | DOH Shafafiya XML download |
| `/api/audit/export` | Audit log CSV export |
| `/api/notifications/export` | Notification log CSV export |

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

Page access is enforced at the **route level** (not just the sidebar). Unauthorized users are redirected to the dashboard. Customize per role in **Employees → Pages Access**.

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

### In-app migration (recommended)

Go to **Setup** (`/setup`) → **Run migration**. This creates all tables, applies incremental schema updates, and seeds the default admin user.

### Manual bootstrap

```bash
mysql -u root -p -e "CREATE DATABASE clinic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p clinic < docs/mysql-schema.sql
```

Schema changes are authored in `src/lib/schema.server.ts`. After editing, run `npm run sync:schema` to update `docs/mysql-schema.sql`.

---

## Backup and restore

From **Setup → Database**:

- **Download backup** — JSON snapshot of all tables (BLOBs encoded as base64)
- **Restore backup** — replaces all data (requires typing `RESTORE BACKUP`)
- **Schema SQL** — export current `CREATE TABLE` statements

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

**Prerequisites:** Dev server running against MySQL with schema migrated.

```bash
npx playwright install
npm run test:e2e
```

Optional env vars:

```env
E2E_BASE_URL=http://localhost:8080
E2E_USER=admin
E2E_PASS=admin123
```

See `tests/e2e/README.md` for details.

---

## Architecture

### Server functions

The backend API is built with TanStack Start `createServerFn` — typed RPC calls from the client via `useServerFn()`. Modules live in `src/lib/functions/` and are re-exported through `src/lib/dcms.functions.ts`. Mutating endpoints call `assertSameOrigin()` for CSRF protection.

### Session auth

- Cookie: `dcms_sid` → `sessions` table
- Duration: `AUTH_SESSION_DAYS` (1–90, default 14)
- Flags: `httpOnly`, `sameSite: strict`, `secure` in production

### Route guard

`_app.tsx` runs `checkAppRouteAccess` on every authenticated route. Forbidden → `/dashboard?denied=<pageKey>`; unauthenticated → `/login?redirect=...`.

### Server-only modules

Files ending in `.server.ts` (`mysql`, `auth`, `schema`, `backup`, `notify`, etc.) must never be imported from client components.

### Deployment targets

- **Cloudflare Workers** — default Nitro target via `@lovable.dev/vite-tanstack-config`
- **Docker** — Node 20 Alpine running the Nitro build output on port 3000
- **Lovable** — connected project; commits sync to the Lovable editor

Set `MYSQL_*` (and optional `RESEND_*` / `NOTIFY_*`) env vars in your hosting environment.

---

## License

Private — connected to [Lovable](https://lovable.dev). Avoid force-pushing published git history.
