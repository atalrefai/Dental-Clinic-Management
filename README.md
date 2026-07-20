# DCMS — Dental Clinic Management System

Enterprise-grade dental clinic platform for UAE clinics: EMR, appointments, treatments (3D tooth chart), billing, insurance claims (DOH Shafafiya), inventory, HR, and payroll.

**Stack:** TanStack Start · React 19 · MySQL 8 · Tailwind CSS · EN/AR bilingual UI

---

## Quick start

### 1. MySQL (Docker — recommended)

```bash
docker compose up -d
```

This starts MySQL 8 on port `3306` with database `clinic` and root password `root`.

### 2. Environment

Copy the example env file and adjust if needed:

```bash
cp .env.example .env
```

Default values work with Docker Compose:

```
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=root
MYSQL_DATABASE=clinic
```

Optional email notifications (Resend):

```
RESEND_API_KEY=
NOTIFY_EMAIL_FROM=
NOTIFY_EMAIL_TO=
```

### 3. Install & run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### 4. First login

1. Go to **Setup** (`/setup`) and click **Run migration**
2. Sign in with default credentials: `admin` / `admin123`
3. Change the admin password from **Employees → Users**

---

## Project structure

```
src/
├── routes/           # Pages & API routes (TanStack file routing)
├── components/       # UI components (AppShell, hr/, dental/, …)
├── lib/
│   ├── dcms.functions.ts      # Main server API barrel
│   ├── functions/             # Modular server functions (auth, system, …)
│   ├── schema.server.ts       # MySQL schema source of truth
│   ├── route-guard.server.ts  # Route-level page access enforcement
│   └── backup.server.ts       # Full database backup/restore
docs/
└── mysql-schema.sql  # Synced from schema.server.ts (npm run sync:schema)
tests/e2e/            # Playwright end-to-end tests
```

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright E2E tests |
| `npm run sync:schema` | Regenerate `docs/mysql-schema.sql` from code |

---

## Roles & access

| Role | Default access |
|------|----------------|
| `admin` | Full system + Setup + Audit |
| `dentist` | Treatments, schedules, inventory |
| `receptionist` | Patients, appointments, invoices, claims |
| `accountant` | Invoices, claims, payroll |
| `inventory` | Inventory, suppliers |

Page access is enforced at the **route level** (not just sidebar). Customize per role in **Employees → Pages Access**.

---

## Backup & restore

From **Setup → Database**:

- **Download backup** — JSON snapshot of all tables (includes BLOBs as base64)
- **Restore backup** — replaces all data (requires typing `RESTORE BACKUP`)
- **Schema SQL** — export current CREATE TABLE statements

---

## Manual schema bootstrap

```bash
mysql -u root -p -e "CREATE DATABASE clinic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p clinic < docs/mysql-schema.sql
```

Or use the in-app **Run migration** on the Setup page.

---

## E2E tests

```bash
npx playwright install
npm run test:e2e
```

See `tests/e2e/README.md` for details.

---

## Deployment

Built for Cloudflare Workers via Nitro (default). Configure MySQL connection env vars in your hosting environment.

---

## License

Private — connected to [Lovable](https://lovable.dev). Avoid force-pushing published git history.
