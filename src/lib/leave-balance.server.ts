/**
 * Leave balance engine: monthly accrual, carry-over, usage, encashment.
 * Server-only — imported by dcms.functions / schema.
 */
import { exec, q } from "./mysql.server";

export type LeaveBalanceRow = {
  id: number;
  employee_id: number;
  leave_type_id: number;
  year: number;
  opening: number;
  accrued: number;
  used: number;
  encashed: number;
  adjusted: number;
};

export function availableDays(b: {
  opening: number; accrued: number; used: number; encashed: number; adjusted: number;
}) {
  return +(
    Number(b.opening) + Number(b.accrued) + Number(b.adjusted)
    - Number(b.used) - Number(b.encashed)
  ).toFixed(2);
}

export async function ensureLeaveBalanceTables() {
  // Extend leave_types
  try {
    const cols = await q<{ COLUMN_NAME: string }>(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leave_types'`,
    );
    const have = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
    const adds: Array<[string, string]> = [
      ["accrues_monthly", "TINYINT(1) NOT NULL DEFAULT 0 AFTER days_per_year"],
      ["carry_over_max", "DECIMAL(6,1) NULL AFTER accrues_monthly"],
      ["allow_encashment", "TINYINT(1) NOT NULL DEFAULT 0 AFTER carry_over_max"],
    ];
    for (const [name, def] of adds) {
      if (!have.has(name)) {
        try { await exec(`ALTER TABLE leave_types ADD COLUMN ${name} ${def}`); } catch { /* */ }
      }
    }
    // Annual Leave accrues + encashable by default
    await exec(
      `UPDATE leave_types SET accrues_monthly=1, allow_encashment=1, carry_over_max=COALESCE(carry_over_max, 15)
       WHERE name LIKE '%Annual%' OR name LIKE '%سنوي%'`,
    );
  } catch { /* */ }

  await exec(`CREATE TABLE IF NOT EXISTS leave_policy (
    id INT PRIMARY KEY DEFAULT 1,
    carry_over_enabled TINYINT(1) NOT NULL DEFAULT 1,
    carry_over_max_days DECIMAL(6,1) NOT NULL DEFAULT 15,
    encashment_day_divisor INT NOT NULL DEFAULT 30,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [{ c: pol }] = await q<{ c: number }>("SELECT COUNT(*) as c FROM leave_policy");
  if (Number(pol) === 0) {
    await exec(
      `INSERT INTO leave_policy (id, carry_over_enabled, carry_over_max_days, encashment_day_divisor)
       VALUES (1, 1, 15, 30)`,
    );
  }

  await exec(`CREATE TABLE IF NOT EXISTS employee_leave_entitlements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    annual_days DECIMAL(6,1) NOT NULL DEFAULT 0,
    UNIQUE KEY uq_ent (employee_id, leave_type_id),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS leave_balances (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    year SMALLINT NOT NULL,
    opening DECIMAL(8,2) NOT NULL DEFAULT 0,
    accrued DECIMAL(8,2) NOT NULL DEFAULT 0,
    used DECIMAL(8,2) NOT NULL DEFAULT 0,
    encashed DECIMAL(8,2) NOT NULL DEFAULT 0,
    adjusted DECIMAL(8,2) NOT NULL DEFAULT 0,
    UNIQUE KEY uq_bal (employee_id, leave_type_id, year),
    INDEX idx_bal_year (year),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS leave_ledger (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    year SMALLINT NOT NULL,
    entry_type ENUM('opening','accrual','usage','encashment','adjustment','carry_over') NOT NULL,
    days DECIMAL(8,2) NOT NULL,
    period VARCHAR(7) NULL,
    ref_type VARCHAR(40) NULL,
    ref_id INT NULL,
    notes VARCHAR(255) NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_led_emp (employee_id, year),
    INDEX idx_led_accrual (employee_id, leave_type_id, year, entry_type, period),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS leave_encashment_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    year SMALLINT NOT NULL,
    days DECIMAL(8,2) NOT NULL,
    daily_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
    amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    status ENUM('pending','approved','rejected','paid') NOT NULL DEFAULT 'pending',
    payroll_id INT NULL,
    payroll_period VARCHAR(7) NULL,
    reviewed_by INT NULL,
    reviewed_at DATETIME NULL,
    review_notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_enc_status (status),
    INDEX idx_enc_emp (employee_id),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Payroll column for leave encashment payout
  try {
    const pcols = await q<{ COLUMN_NAME: string }>(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payroll'`,
    );
    const phave = new Set(pcols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (pcols.length && !phave.has("leave_encashment")) {
      await exec(
        "ALTER TABLE payroll ADD COLUMN leave_encashment DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER allowances",
      );
    }
  } catch { /* */ }
}

export async function getLeavePolicy() {
  const [row] = await q<{
    carry_over_enabled: number;
    carry_over_max_days: number;
    encashment_day_divisor: number;
  }>("SELECT carry_over_enabled, carry_over_max_days, encashment_day_divisor FROM leave_policy WHERE id=1");
  return {
    carry_over_enabled: Number(row?.carry_over_enabled ?? 1) === 1,
    carry_over_max_days: Number(row?.carry_over_max_days ?? 15),
    encashment_day_divisor: Number(row?.encashment_day_divisor ?? 30),
  };
}

/** Ensure entitlement row exists (from leave_types default). */
export async function ensureEntitlement(employeeId: number, leaveTypeId: number) {
  const [lt] = await q<{ days_per_year: number }>(
    "SELECT days_per_year FROM leave_types WHERE id=?",
    [leaveTypeId],
  );
  const annual = Number(lt?.days_per_year ?? 0);
  await exec(
    `INSERT INTO employee_leave_entitlements (employee_id, leave_type_id, annual_days)
     VALUES (?,?,?)
     ON DUPLICATE KEY UPDATE employee_id=employee_id`,
    [employeeId, leaveTypeId, annual],
  );
  const [ent] = await q<{ annual_days: number }>(
    "SELECT annual_days FROM employee_leave_entitlements WHERE employee_id=? AND leave_type_id=?",
    [employeeId, leaveTypeId],
  );
  return Number(ent?.annual_days ?? annual);
}

export async function getOrCreateBalance(
  employeeId: number,
  leaveTypeId: number,
  year: number,
): Promise<LeaveBalanceRow> {
  await ensureEntitlement(employeeId, leaveTypeId);
  let [row] = await q<LeaveBalanceRow>(
    `SELECT id, employee_id, leave_type_id, year, opening, accrued, used, encashed, adjusted
     FROM leave_balances WHERE employee_id=? AND leave_type_id=? AND year=?`,
    [employeeId, leaveTypeId, year],
  );
  if (!row) {
    await exec(
      `INSERT INTO leave_balances (employee_id, leave_type_id, year)
       VALUES (?,?,?)`,
      [employeeId, leaveTypeId, year],
    );
    [row] = await q<LeaveBalanceRow>(
      `SELECT id, employee_id, leave_type_id, year, opening, accrued, used, encashed, adjusted
       FROM leave_balances WHERE employee_id=? AND leave_type_id=? AND year=?`,
      [employeeId, leaveTypeId, year],
    );
  }
  return row!;
}

export async function listBalancesDetailed(year: number, employeeId?: number) {
  const params: unknown[] = [year];
  let empFilter = "";
  if (employeeId) {
    empFilter = " AND e.id=?";
    params.push(employeeId);
  }

  // Ensure balances exist for accruing types
  const staff = await q<{ id: number }>(
    `SELECT id FROM employees WHERE status<>'terminated'${employeeId ? " AND id=?" : ""}`,
    employeeId ? [employeeId] : [],
  );
  const types = await q<{ id: number }>("SELECT id FROM leave_types WHERE active=1");
  for (const e of staff) {
    for (const lt of types) {
      await getOrCreateBalance(e.id, lt.id, year);
    }
  }

  return q(
    `SELECT e.id AS employee_id, e.full_name AS employee_name, e.salary,
            lt.id AS leave_type_id, lt.name AS leave_type_name,
            lt.accrues_monthly, lt.allow_encashment, lt.carry_over_max,
            COALESCE(ent.annual_days, lt.days_per_year) AS annual_days,
            ROUND(COALESCE(ent.annual_days, lt.days_per_year) / 12, 2) AS monthly_accrual,
            b.year, b.opening, b.accrued, b.used, b.encashed, b.adjusted,
            ROUND(b.opening + b.accrued + b.adjusted - b.used - b.encashed, 2) AS remaining
     FROM employees e
     CROSS JOIN leave_types lt
     LEFT JOIN employee_leave_entitlements ent
       ON ent.employee_id = e.id AND ent.leave_type_id = lt.id
     LEFT JOIN leave_balances b
       ON b.employee_id = e.id AND b.leave_type_id = lt.id AND b.year = ?
     WHERE e.status <> 'terminated' AND lt.active=1 ${empFilter}
     ORDER BY e.full_name, lt.name`,
    params,
  );
}

/** Run monthly accrual for YYYY-MM. */
export async function runMonthlyAccrual(period: string, createdBy?: number | null) {
  if (!/^\d{4}-\d{2}$/.test(period)) throw new Error("Invalid period (YYYY-MM)");
  const year = Number(period.slice(0, 4));
  const types = await q<{ id: number; days_per_year: number }>(
    "SELECT id, days_per_year FROM leave_types WHERE active=1 AND accrues_monthly=1",
  );
  const staff = await q<{ id: number }>(
    "SELECT id FROM employees WHERE status='active'",
  );

  let accrued = 0;
  let skipped = 0;

  for (const e of staff) {
    for (const lt of types) {
      const annual = await ensureEntitlement(e.id, lt.id);
      const monthly = +(annual / 12).toFixed(2);
      if (monthly <= 0) continue;

      await getOrCreateBalance(e.id, lt.id, year);

      const [exists] = await q<{ c: number }>(
        `SELECT COUNT(*) AS c FROM leave_ledger
         WHERE employee_id=? AND leave_type_id=? AND year=? AND entry_type='accrual' AND period=?`,
        [e.id, lt.id, year, period],
      );
      if (Number(exists?.c ?? 0) > 0) {
        skipped++;
        continue;
      }

      await exec(
        `INSERT INTO leave_ledger
         (employee_id, leave_type_id, year, entry_type, days, period, notes, created_by)
         VALUES (?, ?, ?, 'accrual', ?, ?, ?, ?)`,
        [e.id, lt.id, year, monthly, period, `Monthly accrual ${period}`, createdBy ?? null],
      );
      await exec(
        `UPDATE leave_balances SET accrued = accrued + ? WHERE employee_id=? AND leave_type_id=? AND year=?`,
        [monthly, e.id, lt.id, year],
      );
      accrued++;
    }
  }

  return { period, year, accrued, skipped };
}

/** Carry unused balance into next year per policy. */
export async function runCarryOver(fromYear: number, createdBy?: number | null) {
  const policy = await getLeavePolicy();
  if (!policy.carry_over_enabled) {
    throw new Error("Carry-over is disabled in leave policy");
  }
  const toYear = fromYear + 1;
  const balances = await q<LeaveBalanceRow & { carry_over_max: number | null }>(
    `SELECT b.*, lt.carry_over_max
     FROM leave_balances b
     JOIN leave_types lt ON lt.id = b.leave_type_id
     WHERE b.year=? AND lt.active=1`,
    [fromYear],
  );

  let carried = 0;
  for (const b of balances) {
    const rem = availableDays(b);
    if (rem <= 0) continue;
    const typeMax = b.carry_over_max != null ? Number(b.carry_over_max) : policy.carry_over_max_days;
    const max = Math.min(rem, typeMax, policy.carry_over_max_days);
    if (max <= 0) continue;

    const next = await getOrCreateBalance(b.employee_id, b.leave_type_id, toYear);
    const [exists] = await q<{ c: number }>(
      `SELECT COUNT(*) AS c FROM leave_ledger
       WHERE employee_id=? AND leave_type_id=? AND year=? AND entry_type='carry_over'`,
      [b.employee_id, b.leave_type_id, toYear],
    );
    if (Number(exists?.c ?? 0) > 0) continue;

    await exec(
      `INSERT INTO leave_ledger
       (employee_id, leave_type_id, year, entry_type, days, period, notes, created_by)
       VALUES (?, ?, ?, 'carry_over', ?, ?, ?, ?)`,
      [
        b.employee_id, b.leave_type_id, toYear, max, String(fromYear),
        `Carry-over from ${fromYear}`, createdBy ?? null,
      ],
    );
    await exec(
      `UPDATE leave_balances SET opening = opening + ? WHERE id=?`,
      [max, next.id],
    );
    carried++;
  }
  return { fromYear, toYear, carried };
}

export async function applyLeaveUsage(
  employeeId: number,
  leaveTypeId: number,
  year: number,
  days: number,
  refId: number,
) {
  const bal = await getOrCreateBalance(employeeId, leaveTypeId, year);
  const rem = availableDays(bal);
  if (days > rem + 0.001) {
    throw new Error(`Insufficient leave balance (${rem} available, ${days} requested)`);
  }
  await exec(
    `UPDATE leave_balances SET used = used + ? WHERE id=?`,
    [days, bal.id],
  );
  try {
    await exec(
      `INSERT INTO leave_ledger
       (employee_id, leave_type_id, year, entry_type, days, ref_type, ref_id, notes)
       VALUES (?, ?, ?, 'usage', ?, 'leave_request', ?, ?)`,
      [employeeId, leaveTypeId, year, days, refId, `Leave request #${refId}`],
    );
  } catch { /* ignore duplicate */ }
}

export function dailyRateFromSalary(salary: number, divisor: number) {
  const d = divisor > 0 ? divisor : 30;
  return +((Number(salary) || 0) / d).toFixed(2);
}

/** Approve encashment: deduct balance + create/update payroll allowance. */
export async function approveEncashment(
  requestId: number,
  reviewerUserId: number,
  payrollPeriod: string,
) {
  if (!/^\d{4}-\d{2}$/.test(payrollPeriod)) throw new Error("Invalid payroll period");

  const [req] = await q<{
    id: number; employee_id: number; leave_type_id: number; year: number;
    days: number; amount: number; status: string;
  }>("SELECT * FROM leave_encashment_requests WHERE id=?", [requestId]);
  if (!req) throw new Error("Encashment request not found");
  if (req.status !== "pending") throw new Error("Request is not pending");

  const bal = await getOrCreateBalance(req.employee_id, req.leave_type_id, req.year);
  const rem = availableDays(bal);
  if (Number(req.days) > rem + 0.001) {
    throw new Error(`Insufficient balance to encash (${rem} available)`);
  }

  const [emp] = await q<{ salary: number }>(
    "SELECT salary FROM employees WHERE id=?",
    [req.employee_id],
  );
  const policy = await getLeavePolicy();
  const daily = dailyRateFromSalary(Number(emp?.salary ?? 0), policy.encashment_day_divisor);
  const amount = +(Number(req.days) * daily).toFixed(2);

  // Deduct balance
  await exec(`UPDATE leave_balances SET encashed = encashed + ? WHERE id=?`, [
    req.days, bal.id,
  ]);
  await exec(
    `INSERT INTO leave_ledger
     (employee_id, leave_type_id, year, entry_type, days, period, ref_type, ref_id, notes, created_by)
     VALUES (?, ?, ?, 'encashment', ?, ?, 'encashment', ?, ?, ?)`,
    [
      req.employee_id, req.leave_type_id, req.year, req.days, payrollPeriod,
      requestId, `Encashment #${requestId}`, reviewerUserId,
    ],
  );

  // Upsert payroll with leave_encashment allowance
  let payrollId: number;
  const [existing] = await q<{ id: number; allowances: number; leave_encashment: number; basic: number; deductions: number }>(
    "SELECT id, allowances, COALESCE(leave_encashment,0) AS leave_encashment, basic, deductions FROM payroll WHERE employee_id=? AND period=?",
    [req.employee_id, payrollPeriod],
  );

  if (existing) {
    const leaveEnc = Number(existing.leave_encashment) + amount;
    const allowances = Number(existing.allowances);
    const net = +(Number(existing.basic) + allowances + leaveEnc - Number(existing.deductions)).toFixed(2);
    await exec(
      `UPDATE payroll SET leave_encashment=?, net=?, status=IF(status='paid','paid','draft') WHERE id=?`,
      [leaveEnc, net, existing.id],
    );
    payrollId = existing.id;
  } else {
    const basic = Number(emp?.salary ?? 0);
    const allowances = +(basic * 0.1).toFixed(2);
    const deductions = +(basic * 0.05).toFixed(2);
    const net = +(basic + allowances + amount - deductions).toFixed(2);
    const r = await exec(
      `INSERT INTO payroll (employee_id, period, basic, allowances, leave_encashment, deductions, net, status)
       VALUES (?,?,?,?,?,?,?, 'draft')`,
      [req.employee_id, payrollPeriod, basic, allowances, amount, deductions, net],
    );
    payrollId = r.insertId;
  }

  await exec(
    `UPDATE leave_encashment_requests
     SET status='approved', daily_rate=?, amount=?, payroll_id=?, payroll_period=?,
         reviewed_by=?, reviewed_at=NOW()
     WHERE id=?`,
    [daily, amount, payrollId, payrollPeriod, reviewerUserId, requestId],
  );

  return { ok: true, amount, daily_rate: daily, payroll_id: payrollId, period: payrollPeriod };
}
