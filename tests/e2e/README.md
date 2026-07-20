# DCMS end-to-end tests

Playwright suites for the three requested behaviors:

- `appointment-conflict.spec.ts` — the appointment scheduler rejects
  overlapping bookings for the same dentist and surfaces the
  `APPT_CONFLICT` error.
- `claim-pack.spec.ts` — `/claims/pack/:id` renders the printable pack
  with patient, service, invoice line items, and status timeline.
- `csrf-session.spec.ts` — mutating server functions require the same
  origin (CSRF) and reject expired session cookies.

## Prerequisites

1. Start the dev server against your MySQL instance:
   ```bash
   bun run dev
   ```
2. Log in once via the UI (`/login`, default `admin` / `admin123`) so the
   schema and default admin are provisioned, or run the migration from
   **System Setup**.
3. Install Playwright the first time you run the tests:
   ```bash
   bun add -D @playwright/test
   bunx playwright install chromium
   ```
4. Set optional env vars:
   - `E2E_BASE_URL` (defaults to `http://localhost:8080`)
   - `E2E_USER` / `E2E_PASS` (defaults to `admin` / `admin123`)

## Run

```bash
bunx playwright test                # all specs
bunx playwright test appointment    # single spec
```

The suite is deliberately conservative: each test cleans up records it
creates so it can run repeatedly against the same database.
