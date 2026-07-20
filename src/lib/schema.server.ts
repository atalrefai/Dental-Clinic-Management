// Server-only. Idempotent schema bootstrap for the DCMS MySQL database.
import { exec, getPool, q } from "./mysql.server";
import { hashPassword } from "./auth.server";

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    file_no VARCHAR(32) UNIQUE,
    full_name VARCHAR(200) NOT NULL,
    full_name_ar VARCHAR(200),
    gender ENUM('male','female','other') DEFAULT 'other',
    dob DATE NULL,
    phone VARCHAR(32),
    email VARCHAR(160),
    emirates_id VARCHAR(32),
    nationality VARCHAR(80),
    address TEXT,
    medical_notes TEXT,
    insurance_provider VARCHAR(120),
    insurance_no VARCHAR(80),
    allergies TEXT,
    chronic_conditions TEXT,
    medications TEXT,
    blood_type VARCHAR(8),
    emergency_contact_name VARCHAR(120),
    emergency_contact_phone VARCHAR(32),
    occupation VARCHAR(120),
    marital_status ENUM('single','married','divorced','widowed','other') DEFAULT 'other',
    preferred_language VARCHAR(40),
    referring_doctor VARCHAR(160),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_patients_name (full_name),
    INDEX idx_patients_phone (phone)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS employees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(200) NOT NULL,
    role VARCHAR(80) NOT NULL,
    specialty VARCHAR(120),
    email VARCHAR(160),
    phone VARCHAR(32),
    address TEXT NULL,
    nationality VARCHAR(80) NULL,
    emirates_id VARCHAR(40) NULL,
    dob DATE NULL,
    gender ENUM('male','female','other') DEFAULT 'other',
    emergency_contact_name VARCHAR(120) NULL,
    emergency_contact_phone VARCHAR(32) NULL,
    notes TEXT NULL,
    salary DECIMAL(12,2) DEFAULT 0,
    hire_date DATE NULL,
    status ENUM('active','on_leave','terminated') DEFAULT 'active',
    user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_emp_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS job_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_job_role_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS specialties (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_specialty_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS clinical_materials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    name_ar VARCHAR(200) NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_clinical_material_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS diagnoses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    details TEXT NOT NULL,
    details_ar TEXT NULL,
    price DECIMAL(12,2) DEFAULT 0,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_diag_code (code)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS diagnosis_procedures (
    id INT AUTO_INCREMENT PRIMARY KEY,
    diagnosis_id INT NOT NULL,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(200) NOT NULL,
    name_ar VARCHAR(200) NULL,
    price DECIMAL(12,2) DEFAULT 0,
    active TINYINT(1) DEFAULT 1,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_dx_proc (diagnosis_id, code),
    INDEX idx_dx_proc_diagnosis (diagnosis_id),
    FOREIGN KEY (diagnosis_id) REFERENCES diagnoses(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    dentist_id INT NULL,
    scheduled_at DATETIME NOT NULL,
    duration_min INT DEFAULT 30,
    status ENUM('scheduled','confirmed','completed','cancelled','no_show') DEFAULT 'scheduled',
    reason VARCHAR(200),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_appt_time (scheduled_at),
    INDEX idx_appt_patient (patient_id),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS doctor_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dentist_id INT NOT NULL,
    day_of_week TINYINT NOT NULL COMMENT '0=Sun .. 6=Sat',
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_doctor_day (dentist_id, day_of_week),
    INDEX idx_ds_dentist (dentist_id),
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS doctor_leave (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dentist_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(200) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dl_dentist (dentist_id),
    INDEX idx_dl_dates (start_date, end_date),
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS treatments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    dentist_id INT NULL,
    appointment_id INT NULL,
    diagnosis_id INT NULL,
    procedure_id INT NULL,
    tooth_no VARCHAR(16),
    tooth_surface VARCHAR(32) NULL,
    tooth_parts VARCHAR(255) NULL,
    procedure_name VARCHAR(200) NOT NULL,
    diagnosis TEXT,
    materials VARCHAR(255) NULL,
    treatment_notes TEXT,
    follow_up_plan TEXT NULL,
    price DECIMAL(12,2) DEFAULT 0,
    estimated_price DECIMAL(12,2) NULL,
    duration_min INT NULL,
    phase ENUM('diagnosis','consent','execution','follow_up') DEFAULT 'execution',
    consent_status ENUM('pending','accepted','rejected','waived') DEFAULT 'pending',
    consented_at DATETIME NULL,
    consent_signature MEDIUMTEXT NULL,
    consent_signer_name VARCHAR(160) NULL,
    inventory_deducted TINYINT(1) DEFAULT 0,
    dentition ENUM('permanent','primary') DEFAULT 'permanent',
    status ENUM('planned','in_progress','completed','cancelled') DEFAULT 'planned',
    performed_on DATETIME,
    sort_order INT DEFAULT 0,
    created_by_user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tx_patient (patient_id),
    INDEX idx_tx_tooth (tooth_no, tooth_surface),
    INDEX idx_tx_appointment (appointment_id),
    INDEX idx_tx_phase (patient_id, phase),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE SET NULL,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    FOREIGN KEY (diagnosis_id) REFERENCES diagnoses(id) ON DELETE SET NULL,
    FOREIGN KEY (procedure_id) REFERENCES diagnosis_procedures(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS treatment_files (
    id INT AUTO_INCREMENT PRIMARY KEY,
    treatment_id INT NOT NULL,
    kind ENUM('photo','xray','document','dicom') DEFAULT 'photo',
    filename VARCHAR(255) NOT NULL,
    mime VARCHAR(100) NOT NULL,
    size_bytes INT DEFAULT 0,
    data LONGBLOB NOT NULL,
    storage_url VARCHAR(500) NULL,
    compare_role ENUM('none','before','after') DEFAULT 'none',
    note VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_txf_treatment (treatment_id),
    FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS treatment_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    name_ar VARCHAR(160) NULL,
    specialty VARCHAR(80) NULL,
    description TEXT NULL,
    items_json JSON NOT NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS treatment_prescriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    treatment_id INT NULL,
    patient_id INT NOT NULL,
    medication VARCHAR(200) NOT NULL,
    dosage VARCHAR(120) NULL,
    instructions TEXT NULL,
    prescribed_on DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_rx_patient (patient_id),
    INDEX idx_rx_treatment (treatment_id),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS clinical_material_stock_map (
    id INT AUTO_INCREMENT PRIMARY KEY,
    clinical_material_id INT NOT NULL,
    inventory_item_id INT NOT NULL,
    qty_per_use DECIMAL(12,2) DEFAULT 1,
    UNIQUE KEY uq_mat_stock (clinical_material_id, inventory_item_id),
    FOREIGN KEY (clinical_material_id) REFERENCES clinical_materials(id) ON DELETE CASCADE,
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS claim_treatments (
    claim_id INT NOT NULL,
    treatment_id INT NOT NULL,
    PRIMARY KEY (claim_id, treatment_id),
    FOREIGN KEY (claim_id) REFERENCES insurance_claims(id) ON DELETE CASCADE,
    FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS invoices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    invoice_no VARCHAR(32) UNIQUE,
    issue_date DATE NOT NULL,
    subtotal DECIMAL(12,2) DEFAULT 0,
    vat DECIMAL(12,2) DEFAULT 0,
    total DECIMAL(12,2) DEFAULT 0,
    paid DECIMAL(12,2) DEFAULT 0,
    status ENUM('draft','issued','paid','partial','void') DEFAULT 'issued',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS invoice_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    treatment_id INT NULL,
    description VARCHAR(255) NOT NULL,
    qty DECIMAL(10,2) DEFAULT 1,
    unit_price DECIMAL(12,2) DEFAULT 0,
    line_total DECIMAL(12,2) DEFAULT 0,
    INDEX idx_ii_treatment (treatment_id),
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
    FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS suppliers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(120),
    phone VARCHAR(32),
    email VARCHAR(160),
    address TEXT,
    trn VARCHAR(40),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS inventory_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(40) UNIQUE,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(80),
    unit VARCHAR(30) DEFAULT 'pcs',
    quantity DECIMAL(12,2) DEFAULT 0,
    reorder_level DECIMAL(12,2) DEFAULT 0,
    cost DECIMAL(12,2) DEFAULT 0,
    supplier_id INT NULL,
    expiry_date DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS payroll (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    period VARCHAR(7) NOT NULL,
    basic DECIMAL(12,2) DEFAULT 0,
    allowances DECIMAL(12,2) DEFAULT 0,
    deductions DECIMAL(12,2) DEFAULT 0,
    net DECIMAL(12,2) DEFAULT 0,
    status ENUM('draft','approved','paid') DEFAULT 'draft',
    paid_on DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_emp_period (employee_id, period),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  // ---------- Auth ----------
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(80) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    role ENUM('admin','dentist','receptionist','accountant','inventory') NOT NULL DEFAULT 'receptionist',
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id INT NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sess_exp (expires_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS role_page_access (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role ENUM('admin','dentist','receptionist','accountant','inventory') NOT NULL,
    page_key VARCHAR(64) NOT NULL,
    allowed TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_role_page (role, page_key),
    INDEX idx_rpa_role (role)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  // ---------- Clinic / Shafafiya (DOH Abu Dhabi) settings ----------
  `CREATE TABLE IF NOT EXISTS clinic_settings (
    id INT PRIMARY KEY DEFAULT 1,
    facility_name VARCHAR(200) NULL,
    facility_id VARCHAR(40) NULL,
    sender_id VARCHAR(40) NULL,
    default_receiver_id VARCHAR(40) NULL,
    disposition_flag VARCHAR(60) DEFAULT 'PRODUCTION',
    app_name_en VARCHAR(200) NULL,
    app_name_ar VARCHAR(200) NULL,
    app_tagline_en VARCHAR(300) NULL,
    app_tagline_ar VARCHAR(300) NULL,
    logo_mime VARCHAR(100) NULL,
    logo_data MEDIUMBLOB NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  // ---------- Insurance Claims ----------
  `CREATE TABLE IF NOT EXISTS insurance_providers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL UNIQUE,
    doh_payer_id VARCHAR(40) NULL,
    receiver_id VARCHAR(40) NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ins_prov_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS insurance_claims (
    id INT AUTO_INCREMENT PRIMARY KEY,
    claim_no VARCHAR(40) UNIQUE,
    patient_id INT NOT NULL,
    invoice_id INT NULL,
    provider VARCHAR(160) NOT NULL,
    policy_no VARCHAR(80),
    service_date DATE NOT NULL,
    diagnosis TEXT,
    principal_diagnosis_code VARCHAR(20) NULL,
    authorization_no VARCHAR(80) NULL,
    encounter_type TINYINT DEFAULT 1,
    disposition_flag VARCHAR(60) NULL,
    amount_claimed DECIMAL(12,2) DEFAULT 0,
    amount_approved DECIMAL(12,2) DEFAULT 0,
    status ENUM('draft','submitted','under_review','approved','partial','rejected','paid') DEFAULT 'draft',
    submitted_at DATETIME NULL,
    decision_at DATETIME NULL,
    xml_exported_at DATETIME NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_claim_patient (patient_id),
    INDEX idx_claim_status (status),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  // ---------- Audit Log ----------
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    username VARCHAR(80) NULL,
    action VARCHAR(64) NOT NULL,
    entity VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NULL,
    ip VARCHAR(64) NULL,
    meta JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_time (created_at),
    INDEX idx_audit_entity (entity, entity_id),
    INDEX idx_audit_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  // ---------- Notification Log ----------
  `CREATE TABLE IF NOT EXISTS notification_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_type VARCHAR(32) NOT NULL,
    entity_id VARCHAR(64) NULL,
    subject VARCHAR(255) NOT NULL,
    recipient VARCHAR(255) NULL,
    status ENUM('sent','failed','not_configured') NOT NULL,
    reason VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_time (created_at),
    INDEX idx_notif_event (event_type),
    INDEX idx_notif_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

/** Add columns that older installs may be missing (CREATE IF NOT EXISTS won't alter). */
let treatmentColumnsReady = false;

export async function ensureTreatmentColumns() {
  if (treatmentColumnsReady) return;
  const cols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'treatments'`,
  );
  if (cols.length === 0) return; // table not created yet
  const have = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
  const adds: Array<[string, string]> = [
    ["tooth_surface", "VARCHAR(32) NULL AFTER tooth_no"],
    ["tooth_parts", "VARCHAR(255) NULL AFTER tooth_surface"],
    ["materials", "VARCHAR(255) NULL AFTER diagnosis"],
    ["follow_up_plan", "TEXT NULL AFTER treatment_notes"],
    ["sort_order", "INT DEFAULT 0 AFTER performed_on"],
    ["appointment_id", "INT NULL AFTER dentist_id"],
    ["diagnosis_id", "INT NULL AFTER appointment_id"],
    ["procedure_id", "INT NULL AFTER diagnosis_id"],
    ["estimated_price", "DECIMAL(12,2) NULL AFTER price"],
    ["duration_min", "INT NULL AFTER estimated_price"],
    ["phase", "ENUM('diagnosis','consent','execution','follow_up') DEFAULT 'execution' AFTER duration_min"],
    ["consent_status", "ENUM('pending','accepted','rejected','waived') DEFAULT 'pending' AFTER phase"],
    ["consented_at", "DATETIME NULL AFTER consent_status"],
    ["consent_signature", "MEDIUMTEXT NULL AFTER consented_at"],
    ["consent_signer_name", "VARCHAR(160) NULL AFTER consent_signature"],
    ["inventory_deducted", "TINYINT(1) DEFAULT 0 AFTER consent_signer_name"],
    ["dentition", "ENUM('permanent','primary') DEFAULT 'permanent' AFTER inventory_deducted"],
    ["created_by_user_id", "INT NULL AFTER sort_order"],
  ];
  const addedSortOrder = !have.has("sort_order");
  const needsCreatedByBackfill = !have.has("created_by_user_id");
  for (const [name, def] of adds) {
    if (!have.has(name)) {
      await exec(`ALTER TABLE treatments ADD COLUMN ${name} ${def}`);
    }
  }
  try {
    await exec("CREATE INDEX idx_tx_appointment ON treatments (appointment_id)");
  } catch { /* exists */ }
  try {
    await exec("CREATE INDEX idx_tx_phase ON treatments (patient_id, phase)");
  } catch { /* exists */ }
  // Backfill sort_order once so existing rows keep a stable list order.
  if (addedSortOrder) {
    try {
      await exec(
        `UPDATE treatments t
         JOIN (
           SELECT id,
                  ROW_NUMBER() OVER (
                    PARTITION BY patient_id
                    ORDER BY COALESCE(performed_on, created_at) DESC, id DESC
                  ) - 1 AS rn
           FROM treatments
         ) ranked ON ranked.id = t.id
         SET t.sort_order = ranked.rn`,
      );
    } catch {
      // MySQL < 8 fallback: use id as order key
      await exec("UPDATE treatments SET sort_order = id WHERE sort_order = 0 OR sort_order IS NULL");
    }
  }
  // Widen performed_on from DATE → DATETIME so save stores date and time.
  const performedCol = await q<{ DATA_TYPE: string }>(
    `SELECT DATA_TYPE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'treatments' AND COLUMN_NAME = 'performed_on'`,
  );
  if (performedCol[0]?.DATA_TYPE?.toLowerCase() === "date") {
    await exec("ALTER TABLE treatments MODIFY COLUMN performed_on DATETIME NULL");
  }
  if (needsCreatedByBackfill) {
    try {
      await exec(
        `UPDATE treatments t
         INNER JOIN (
           SELECT a.entity_id, a.user_id
           FROM audit_logs a
           INNER JOIN (
             SELECT entity_id, MIN(created_at) AS min_at
             FROM audit_logs
             WHERE entity = 'treatment' AND action = 'create'
             GROUP BY entity_id
           ) first ON first.entity_id = a.entity_id AND first.min_at = a.created_at
           WHERE a.entity = 'treatment' AND a.action = 'create' AND a.user_id IS NOT NULL
         ) al ON al.entity_id = CAST(t.id AS CHAR)
         SET t.created_by_user_id = al.user_id
         WHERE t.created_by_user_id IS NULL`,
      );
    } catch { /* backfill optional */ }
  }
  try {
    await exec("CREATE INDEX idx_tx_tooth ON treatments (tooth_no, tooth_surface)");
  } catch {
    /* already exists */
  }
  // Attachments table for older installs (initSchema handles fresh ones).
  await exec(
    `CREATE TABLE IF NOT EXISTS treatment_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      treatment_id INT NOT NULL,
      kind ENUM('photo','xray','document','dicom') DEFAULT 'photo',
      filename VARCHAR(255) NOT NULL,
      mime VARCHAR(100) NOT NULL,
      size_bytes INT DEFAULT 0,
      data LONGBLOB NOT NULL,
      storage_url VARCHAR(500) NULL,
      compare_role ENUM('none','before','after') DEFAULT 'none',
      note VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_txf_treatment (treatment_id),
      FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  const fileCols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'treatment_files'`,
  );
  if (fileCols.length) {
    const fh = new Set(fileCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!fh.has("storage_url")) {
      await exec("ALTER TABLE treatment_files ADD COLUMN storage_url VARCHAR(500) NULL AFTER data");
    }
    if (!fh.has("compare_role")) {
      await exec(
        "ALTER TABLE treatment_files ADD COLUMN compare_role ENUM('none','before','after') DEFAULT 'none' AFTER storage_url",
      );
    }
    try {
      await exec(
        "ALTER TABLE treatment_files MODIFY COLUMN kind ENUM('photo','xray','document','dicom') DEFAULT 'photo'",
      );
    } catch { /* ignore */ }
  }

  await exec(
    `CREATE TABLE IF NOT EXISTS treatment_templates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      name_ar VARCHAR(160) NULL,
      specialty VARCHAR(80) NULL,
      description TEXT NULL,
      items_json JSON NOT NULL,
      active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  await exec(
    `CREATE TABLE IF NOT EXISTS treatment_prescriptions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      treatment_id INT NULL,
      patient_id INT NOT NULL,
      medication VARCHAR(200) NOT NULL,
      dosage VARCHAR(120) NULL,
      instructions TEXT NULL,
      prescribed_on DATE NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_rx_patient (patient_id),
      INDEX idx_rx_treatment (treatment_id),
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  await exec(
    `CREATE TABLE IF NOT EXISTS clinical_material_stock_map (
      id INT AUTO_INCREMENT PRIMARY KEY,
      clinical_material_id INT NOT NULL,
      inventory_item_id INT NOT NULL,
      qty_per_use DECIMAL(12,2) DEFAULT 1,
      UNIQUE KEY uq_mat_stock (clinical_material_id, inventory_item_id),
      FOREIGN KEY (clinical_material_id) REFERENCES clinical_materials(id) ON DELETE CASCADE,
      FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  await exec(
    `CREATE TABLE IF NOT EXISTS claim_treatments (
      claim_id INT NOT NULL,
      treatment_id INT NOT NULL,
      PRIMARY KEY (claim_id, treatment_id),
      FOREIGN KEY (claim_id) REFERENCES insurance_claims(id) ON DELETE CASCADE,
      FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );

  const iiCols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoice_items'`,
  );
  if (iiCols.length) {
    const ih = new Set(iiCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!ih.has("treatment_id")) {
      await exec("ALTER TABLE invoice_items ADD COLUMN treatment_id INT NULL AFTER invoice_id");
      try {
        await exec("CREATE INDEX idx_ii_treatment ON invoice_items (treatment_id)");
      } catch { /* exists */ }
    }
  }

  const [{ c: tplCount }] = await q<{ c: number }>("SELECT COUNT(*) AS c FROM treatment_templates");
  if (Number(tplCount ?? 0) === 0) {
    const templates = [
      {
        name: "Comprehensive restoration",
        name_ar: "ترميم شامل",
        specialty: "Restorative",
        items: [
          { procedure_name: "Exam & diagnosis", phase: "diagnosis", price: 150, duration_min: 30 },
          { procedure_name: "Composite restoration", phase: "execution", price: 450, duration_min: 45 },
          { procedure_name: "Polish & review", phase: "follow_up", price: 100, duration_min: 20 },
        ],
      },
      {
        name: "Root canal therapy",
        name_ar: "علاج قناة الجذر",
        specialty: "Endodontics",
        items: [
          { procedure_name: "Pulp diagnosis", phase: "diagnosis", price: 200, duration_min: 30 },
          { procedure_name: "RCT — canal preparation", phase: "execution", price: 1200, duration_min: 90 },
          { procedure_name: "Final obturation", phase: "execution", price: 800, duration_min: 60 },
          { procedure_name: "Crown prep follow-up", phase: "follow_up", price: 300, duration_min: 40 },
        ],
      },
      {
        name: "Single implant",
        name_ar: "زراعة سن واحد",
        specialty: "Implantology",
        items: [
          { procedure_name: "CBCT & plan", phase: "diagnosis", price: 400, duration_min: 40 },
          { procedure_name: "Implant placement", phase: "execution", price: 4500, duration_min: 90 },
          { procedure_name: "Abutment & crown", phase: "execution", price: 2800, duration_min: 60 },
          { procedure_name: "Osseointegration review", phase: "follow_up", price: 150, duration_min: 20 },
        ],
      },
      {
        name: "Orthodontic start",
        name_ar: "بداية تقويم",
        specialty: "Orthodontics",
        items: [
          { procedure_name: "Ortho records", phase: "diagnosis", price: 500, duration_min: 45 },
          { procedure_name: "Appliance bonding", phase: "execution", price: 3500, duration_min: 90 },
          { procedure_name: "Adjustment visit", phase: "follow_up", price: 200, duration_min: 30 },
        ],
      },
    ];
    for (const tpl of templates) {
      await exec(
        `INSERT INTO treatment_templates (name, name_ar, specialty, items_json, active)
         VALUES (?,?,?,CAST(? AS JSON),1)`,
        [tpl.name, tpl.name_ar, tpl.specialty, JSON.stringify(tpl.items)],
      );
    }
  }

  await exec(
    `CREATE TABLE IF NOT EXISTS treatment_plans (
      id INT AUTO_INCREMENT PRIMARY KEY,
      patient_id INT NOT NULL,
      dentist_id INT NULL,
      name VARCHAR(200) NOT NULL,
      description TEXT NULL,
      status ENUM('draft','active','approved','completed','cancelled') DEFAULT 'draft',
      total_estimated DECIMAL(12,2) NULL,
      approved_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_plan_patient (patient_id),
      INDEX idx_plan_status (status),
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  const txCols2 = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'treatments'`,
  );
  const havePlan = new Set(txCols2.map((c) => c.COLUMN_NAME.toLowerCase()));
  if (!havePlan.has("plan_id")) {
    await exec("ALTER TABLE treatments ADD COLUMN plan_id INT NULL AFTER appointment_id");
    try {
      await exec("CREATE INDEX idx_tx_plan ON treatments (plan_id)");
      await exec(
        `ALTER TABLE treatments ADD CONSTRAINT fk_tx_plan
         FOREIGN KEY (plan_id) REFERENCES treatment_plans(id) ON DELETE SET NULL`,
      );
    } catch { /* index/FK may exist */ }
  }

  treatmentColumnsReady = true;
}

/** Add extended patient columns for older installs. */
let patientColumnsReady = false;

export async function ensurePatientColumns() {
  if (patientColumnsReady) return;
  const cols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients'`,
  );
  if (cols.length === 0) return;
  const have = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
  const adds: Array<[string, string]> = [
    ["allergies", "TEXT NULL AFTER insurance_no"],
    ["chronic_conditions", "TEXT NULL AFTER allergies"],
    ["medications", "TEXT NULL AFTER chronic_conditions"],
    ["blood_type", "VARCHAR(8) NULL AFTER medications"],
    ["emergency_contact_name", "VARCHAR(120) NULL AFTER blood_type"],
    ["emergency_contact_phone", "VARCHAR(32) NULL AFTER emergency_contact_name"],
    ["occupation", "VARCHAR(120) NULL AFTER emergency_contact_phone"],
    ["marital_status", "ENUM('single','married','divorced','widowed','other') DEFAULT 'other' AFTER occupation"],
    ["preferred_language", "VARCHAR(40) NULL AFTER marital_status"],
    ["referring_doctor", "VARCHAR(160) NULL AFTER preferred_language"],
    ["family_head_id", "INT NULL AFTER referring_doctor"],
    ["id_scan_metadata", "JSON NULL AFTER family_head_id"],
  ];
  for (const [name, def] of adds) {
    if (!have.has(name)) {
      await exec(`ALTER TABLE patients ADD COLUMN ${name} ${def}`);
    }
  }
  if (!have.has("family_head_id")) {
    try {
      await exec(
        `ALTER TABLE patients ADD CONSTRAINT fk_patients_family_head
         FOREIGN KEY (family_head_id) REFERENCES patients(id) ON DELETE SET NULL`,
      );
    } catch { /* may already exist */ }
    try {
      await exec("CREATE INDEX idx_patients_family_head ON patients (family_head_id)");
    } catch { /* ignore */ }
  }
  patientColumnsReady = true;
}

/** Add extended employee columns for older installs. */
let employeeColumnsReady = false;

export async function ensureEmployeeColumns() {
  const cols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'employees'`,
  );
  if (cols.length === 0) return;
  const have = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
  // Re-run if new HR columns are still missing (cache can go stale across deploys).
  if (employeeColumnsReady && have.has("passport_expiry") && have.has("reporting_to") && have.has("employee_no")) {
    return;
  }
  const adds: Array<[string, string]> = [
    ["address", "TEXT NULL AFTER phone"],
    ["nationality", "VARCHAR(80) NULL AFTER address"],
    ["emirates_id", "VARCHAR(40) NULL AFTER nationality"],
    ["dob", "DATE NULL AFTER emirates_id"],
    ["gender", "ENUM('male','female','other') DEFAULT 'other' AFTER dob"],
    ["emergency_contact_name", "VARCHAR(120) NULL AFTER gender"],
    ["emergency_contact_phone", "VARCHAR(32) NULL AFTER emergency_contact_name"],
    ["notes", "TEXT NULL AFTER emergency_contact_phone"],
    ["user_id", "INT NULL AFTER status"],
    ["doh_license_no", "VARCHAR(40) NULL AFTER emirates_id"],
    ["employee_no", "VARCHAR(40) NULL AFTER id"],
    ["department", "VARCHAR(120) NULL AFTER role"],
    ["contract_type", "ENUM('permanent','fixed_term','part_time','contractor') DEFAULT 'permanent' AFTER hire_date"],
    ["contract_end", "DATE NULL AFTER contract_type"],
    ["probation_end", "DATE NULL AFTER contract_end"],
    ["passport_no", "VARCHAR(60) NULL AFTER doh_license_no"],
    ["passport_expiry", "DATE NULL AFTER passport_no"],
    ["visa_no", "VARCHAR(60) NULL AFTER passport_expiry"],
    ["visa_expiry", "DATE NULL AFTER visa_no"],
    ["bank_name", "VARCHAR(120) NULL AFTER visa_expiry"],
    ["bank_iban", "VARCHAR(64) NULL AFTER bank_name"],
    ["work_location", "VARCHAR(160) NULL AFTER department"],
    ["reporting_to", "INT NULL AFTER user_id"],
  ];
  for (const [name, def] of adds) {
    if (!have.has(name)) {
      try {
        await exec(`ALTER TABLE employees ADD COLUMN ${name} ${def}`);
      } catch {
        /* race / already exists */
      }
    }
  }
  try {
    await exec("CREATE INDEX idx_emp_user ON employees (user_id)");
  } catch {
    /* already exists */
  }
  try {
    await exec("CREATE UNIQUE INDEX uq_emp_no ON employees (employee_no)");
  } catch {
    /* already exists or nulls */
  }
  employeeColumnsReady = true;
}

/** Leave, attendance, and employee documents for the HR module. */
let hrTablesReady = false;

export async function ensureHrTables() {
  await ensureEmployeeColumns();

  await exec(`CREATE TABLE IF NOT EXISTS leave_types (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    days_per_year DECIMAL(6,1) DEFAULT 0,
    paid TINYINT(1) DEFAULT 1,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS leave_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    leave_type_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days DECIMAL(6,1) NOT NULL DEFAULT 1,
    reason TEXT NULL,
    status ENUM('pending','approved','rejected','cancelled') DEFAULT 'pending',
    approver_id INT NULL,
    reviewed_by INT NULL,
    reviewed_at DATETIME NULL,
    review_notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_lr_emp (employee_id),
    INDEX idx_lr_status (status),
    INDEX idx_lr_dates (start_date, end_date),
    INDEX idx_lr_approver (approver_id),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Migrate approver_id for older leave_requests tables
  try {
    const lrCols = await q<{ COLUMN_NAME: string }>(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leave_requests'`,
    );
    const haveLr = new Set(lrCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (lrCols.length > 0 && !haveLr.has("approver_id")) {
      await exec("ALTER TABLE leave_requests ADD COLUMN approver_id INT NULL AFTER employee_id");
      try {
        await exec("CREATE INDEX idx_lr_approver ON leave_requests (approver_id)");
      } catch { /* exists */ }
    }
  } catch { /* table may not exist yet */ }

  await exec(`CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    work_date DATE NOT NULL,
    check_in TIME NULL,
    check_out TIME NULL,
    status ENUM('present','absent','late','half_day','holiday','leave') DEFAULT 'present',
    notes VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_att_emp_date (employee_id, work_date),
    INDEX idx_att_date (work_date),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS employee_documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    doc_type VARCHAR(80) NOT NULL,
    title VARCHAR(200) NOT NULL,
    issue_date DATE NULL,
    expiry_date DATE NULL,
    notes TEXT NULL,
    filename VARCHAR(255) NULL,
    mime VARCHAR(100) NULL,
    size_bytes INT DEFAULT 0,
    data MEDIUMBLOB NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ed_emp (employee_id),
    INDEX idx_ed_expiry (expiry_date),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  if (!hrTablesReady) {
    const [{ c }] = await q<{ c: number }>("SELECT COUNT(*) as c FROM leave_types");
    if (Number(c) === 0) {
      await exec(
        `INSERT INTO leave_types (name, days_per_year, paid, active) VALUES
         ('Annual Leave',30,1,1),
         ('Sick Leave',15,1,1),
         ('Unpaid Leave',0,0,1),
         ('Maternity Leave',45,1,1),
         ('Emergency Leave',5,1,1)`,
      );
    }
  }

  await ensureAdminEmployeeProfiles();
  const { ensureLeaveBalanceTables } = await import("./leave-balance.server");
  await ensureLeaveBalanceTables();
  hrTablesReady = true;
}

/** Ensure every admin login has a linked employees row so they appear in HR · Employees. */
export async function ensureAdminEmployeeProfiles() {
  try {
    await exec(`INSERT IGNORE INTO job_roles (name, active) VALUES ('Administrator', 1)`);
  } catch { /* job_roles may not exist yet */ }

  const orphans = await q<{ id: number; full_name: string; active: number }>(
    `SELECT u.id, u.full_name, u.active
     FROM users u
     LEFT JOIN employees e ON e.user_id = u.id
     WHERE u.role = 'admin' AND e.id IS NULL`,
  );
  for (const u of orphans) {
    await exec(
      `INSERT INTO employees (full_name, role, department, status, user_id)
       VALUES (?, 'Administrator', 'Administration', ?, ?)`,
      [u.full_name || "Administrator", u.active ? "active" : "terminated", u.id],
    );
  }
}

/** DOH Shafafiya claim export columns and clinic settings. */
let dohClaimColumnsReady = false;

export async function ensureDohClaimColumns() {
  if (dohClaimColumnsReady) return;

  await exec(`CREATE TABLE IF NOT EXISTS clinic_settings (
    id INT PRIMARY KEY DEFAULT 1,
    facility_name VARCHAR(200) NULL,
    facility_id VARCHAR(40) NULL,
    sender_id VARCHAR(40) NULL,
    default_receiver_id VARCHAR(40) NULL,
    disposition_flag VARCHAR(60) DEFAULT 'PRODUCTION',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [{ c: settingsCount }] = await q<{ c: number }>("SELECT COUNT(*) AS c FROM clinic_settings");
  if (Number(settingsCount ?? 0) === 0) {
    await exec("INSERT INTO clinic_settings (id) VALUES (1)");
  }

  const ipCols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insurance_providers'`,
  );
  if (ipCols.length) {
    const ipHave = new Set(ipCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    if (!ipHave.has("doh_payer_id")) {
      await exec("ALTER TABLE insurance_providers ADD COLUMN doh_payer_id VARCHAR(40) NULL AFTER name");
    }
    if (!ipHave.has("receiver_id")) {
      await exec("ALTER TABLE insurance_providers ADD COLUMN receiver_id VARCHAR(40) NULL AFTER doh_payer_id");
    }
  }

  const icCols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insurance_claims'`,
  );
  if (icCols.length) {
    const icHave = new Set(icCols.map((c) => c.COLUMN_NAME.toLowerCase()));
    const icAdds: Array<[string, string]> = [
      ["principal_diagnosis_code", "VARCHAR(20) NULL AFTER diagnosis"],
      ["authorization_no", "VARCHAR(80) NULL AFTER principal_diagnosis_code"],
      ["encounter_type", "TINYINT DEFAULT 1 AFTER authorization_no"],
      ["disposition_flag", "VARCHAR(60) NULL AFTER encounter_type"],
      ["xml_exported_at", "DATETIME NULL AFTER decision_at"],
    ];
    for (const [name, def] of icAdds) {
      if (!icHave.has(name)) {
        await exec(`ALTER TABLE insurance_claims ADD COLUMN ${name} ${def}`);
      }
    }
  }

  await seedShafafiyaDefaults();
  dohClaimColumnsReady = true;
}

/** App branding columns on clinic_settings (icon, display name). */
let brandingColumnsReady = false;

export async function ensureBrandingColumns() {
  if (brandingColumnsReady) return;

  await exec(`CREATE TABLE IF NOT EXISTS clinic_settings (
    id INT PRIMARY KEY DEFAULT 1,
    facility_name VARCHAR(200) NULL,
    facility_id VARCHAR(40) NULL,
    sender_id VARCHAR(40) NULL,
    default_receiver_id VARCHAR(40) NULL,
    disposition_flag VARCHAR(60) DEFAULT 'PRODUCTION',
    legal_name VARCHAR(200) NULL,
    phone VARCHAR(50) NULL,
    email VARCHAR(160) NULL,
    address VARCHAR(500) NULL,
    trn VARCHAR(80) NULL,
    app_name_en VARCHAR(200) NULL,
    app_name_ar VARCHAR(200) NULL,
    app_tagline_en VARCHAR(300) NULL,
    app_tagline_ar VARCHAR(300) NULL,
    logo_mime VARCHAR(100) NULL,
    logo_data MEDIUMBLOB NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [{ c: settingsCount }] = await q<{ c: number }>("SELECT COUNT(*) AS c FROM clinic_settings");
  if (Number(settingsCount ?? 0) === 0) {
    await exec("INSERT INTO clinic_settings (id) VALUES (1)");
  }

  const cols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clinic_settings'`,
  );
  const have = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
  const adds: Array<[string, string]> = [
    ["legal_name", "VARCHAR(200) NULL"],
    ["phone", "VARCHAR(50) NULL"],
    ["email", "VARCHAR(160) NULL"],
    ["address", "VARCHAR(500) NULL"],
    ["trn", "VARCHAR(80) NULL"],
    ["app_name_en", "VARCHAR(200) NULL"],
    ["app_name_ar", "VARCHAR(200) NULL"],
    ["app_tagline_en", "VARCHAR(300) NULL"],
    ["app_tagline_ar", "VARCHAR(300) NULL"],
    ["logo_mime", "VARCHAR(100) NULL"],
    ["logo_data", "MEDIUMBLOB NULL"],
  ];
  for (const [name, def] of adds) {
    if (!have.has(name)) {
      await exec(`ALTER TABLE clinic_settings ADD COLUMN ${name} ${def}`);
    }
  }

  brandingColumnsReady = true;
}

/** Idempotent DOH Shafafiya defaults for Abu Dhabi dental clinics (fills only empty values). */
export async function seedShafafiyaDefaults() {
  const [{ c: settingsCount }] = await q<{ c: number }>("SELECT COUNT(*) AS c FROM clinic_settings");
  if (Number(settingsCount ?? 0) === 0) {
    await exec("INSERT INTO clinic_settings (id) VALUES (1)");
  }
  await exec(
    `UPDATE clinic_settings SET
       facility_name = COALESCE(NULLIF(TRIM(facility_name), ''), 'Dental Clinic UAE'),
       facility_id = COALESCE(NULLIF(TRIM(facility_id), ''), 'MF5375'),
       sender_id = COALESCE(NULLIF(TRIM(sender_id), ''), 'MF5375'),
       default_receiver_id = COALESCE(NULLIF(TRIM(default_receiver_id), ''), 'D001'),
       disposition_flag = COALESCE(NULLIF(TRIM(disposition_flag), ''), 'TEST')
     WHERE id = 1`,
  );

  const providers: Array<{ name: string; payer: string; receiver: string }> = [
    { name: "Daman", payer: "E001", receiver: "D001" },
    { name: "Oman Insurance", payer: "E002", receiver: "D001" },
    { name: "Sukoon", payer: "E002", receiver: "D001" },
    { name: "NAS", payer: "E003", receiver: "D001" },
    { name: "Neuron", payer: "E004", receiver: "D001" },
    { name: "ADNIC", payer: "E005", receiver: "D001" },
    { name: "Thiqa", payer: "E006", receiver: "D001" },
  ];
  for (const p of providers) {
    try {
      await exec(
        `INSERT INTO insurance_providers (name, doh_payer_id, receiver_id, active) VALUES (?,?,?,1)
         ON DUPLICATE KEY UPDATE
           doh_payer_id = COALESCE(NULLIF(TRIM(doh_payer_id), ''), VALUES(doh_payer_id)),
           receiver_id = COALESCE(NULLIF(TRIM(receiver_id), ''), VALUES(receiver_id))`,
        [p.name, p.payer, p.receiver],
      );
    } catch { /* table may not exist yet */ }
  }

  try {
    await exec(
      `UPDATE employees SET doh_license_no = 'GD16620'
       WHERE (doh_license_no IS NULL OR TRIM(doh_license_no) = '')
         AND LOWER(role) LIKE '%dentist%'
         AND status = 'active'`,
    );
  } catch { /* column may not exist yet */ }
}

/** Add bilingual diagnosis columns for older installs. */
let diagnosesColumnsReady = false;

export async function ensureDiagnosesColumns() {
  if (diagnosesColumnsReady) return;
  const cols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'diagnoses'`,
  );
  if (cols.length === 0) return;
  const have = new Set(cols.map((c) => c.COLUMN_NAME.toLowerCase()));
  if (!have.has("details_ar")) {
    await exec("ALTER TABLE diagnoses ADD COLUMN details_ar TEXT NULL AFTER details");
  }
  if (!have.has("price")) {
    await exec("ALTER TABLE diagnoses ADD COLUMN price DECIMAL(12,2) DEFAULT 0 AFTER details_ar");
  }
  diagnosesColumnsReady = true;
}

/** Ensure diagnosis_procedures exists on older installs. */
let diagnosisProceduresReady = false;

export async function ensureDiagnosisProceduresTable() {
  if (diagnosisProceduresReady) return;
  await ensureDiagnosesColumns();
  await exec(`CREATE TABLE IF NOT EXISTS diagnosis_procedures (
    id INT AUTO_INCREMENT PRIMARY KEY,
    diagnosis_id INT NOT NULL,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(200) NOT NULL,
    name_ar VARCHAR(200) NULL,
    price DECIMAL(12,2) DEFAULT 0,
    active TINYINT(1) DEFAULT 1,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_dx_proc (diagnosis_id, code),
    INDEX idx_dx_proc_diagnosis (diagnosis_id),
    FOREIGN KEY (diagnosis_id) REFERENCES diagnoses(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  diagnosisProceduresReady = true;
}

/** Ensure clinical_materials exists on older installs. */
let clinicalMaterialsReady = false;

export async function ensureClinicalMaterialsTable() {
  if (clinicalMaterialsReady) return;
  await exec(`CREATE TABLE IF NOT EXISTS clinical_materials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    name_ar VARCHAR(200) NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_clinical_material_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  clinicalMaterialsReady = true;
}

export const UAE_CLINICAL_MATERIALS: Array<{ name: string; name_ar: string }> = [
  { name: "Composite A1", name_ar: "كومبوزيت A1" },
  { name: "Composite A2", name_ar: "كومبوزيت A2" },
  { name: "Composite A3", name_ar: "كومبوزيت A3" },
  { name: "Composite B1", name_ar: "كومبوزيت B1" },
  { name: "Composite B2", name_ar: "كومبوزيت B2" },
  { name: "Flowable composite", name_ar: "كومبوزيت سائل" },
  { name: "Amalgam", name_ar: "أملغم" },
  { name: "Glass ionomer cement", name_ar: "إسمنت زجاجي أيوني" },
  { name: "Resin-modified GIC", name_ar: "إسمنت زجاجي أيوني معدل بالراتنج" },
  { name: "Calcium hydroxide liner", name_ar: "بطانة هيدروكسيد الكالسيوم" },
  { name: "MTA", name_ar: "إم تي إيه (MTA)" },
  { name: "Gutta-percha", name_ar: "غوتا بيركا" },
  { name: "Root canal sealer", name_ar: "مادة حشو قناة الجذر" },
  { name: "Sodium hypochlorite 2.5%", name_ar: "هيبوكلوريت الصوديوم 2.5%" },
  { name: "EDTA 17%", name_ar: "EDTA 17%" },
  { name: "Local anesthetic (Lidocaine)", name_ar: "تخدير موضعي (ليدوكايين)" },
  { name: "Local anesthetic (Articaine)", name_ar: "تخدير موضعي (أرتيكايين)" },
  { name: "Bonding agent", name_ar: "مادة ربط" },
  { name: "Etchant gel", name_ar: "جل تخريش" },
  { name: "Temporary filling (Cavit)", name_ar: "حشوة مؤقتة (كافيت)" },
  { name: "Zinc oxide eugenol", name_ar: "أكسيد الزنك والأوجينول" },
  { name: "Porcelain / ceramic", name_ar: "بورسلين / سيراميك" },
  { name: "Zirconia", name_ar: "زركونيا" },
  { name: "Impression material (PVS)", name_ar: "مادة طبع (PVS)" },
  { name: "Alginate", name_ar: "ألجينات" },
  { name: "Suture (absorbable)", name_ar: "خيط جراحي قابل للامتصاص" },
  { name: "Bone graft material", name_ar: "مادة طعم عظمي" },
  { name: "Membrane (collagen)", name_ar: "غشاء كولاجين" },
  { name: "Prophy paste", name_ar: "معجون تلميع" },
  { name: "Fluoride varnish", name_ar: "ورنيش فلورايد" },
];

let clinicalMaterialsSeeded = false;

export async function seedClinicalMaterials() {
  if (clinicalMaterialsSeeded) return { seeded: 0 };
  await ensureClinicalMaterialsTable();
  let seeded = 0;
  for (const row of UAE_CLINICAL_MATERIALS) {
    try {
      await exec(
        "INSERT INTO clinical_materials (name, name_ar, active) VALUES (?,?,1)",
        [row.name, row.name_ar],
      );
      seeded += 1;
    } catch {
      /* already exists */
    }
  }
  clinicalMaterialsSeeded = true;
  return { seeded };
}

/** Common UAE dental ICD-10 codes with indicative private-clinic service fees (AED). */
export const UAE_DENTAL_DIAGNOSES: Array<{
  code: string; details: string; details_ar: string; price: number;
}> = [
  { code: "K00.0", details: "Anodontia", details_ar: "انعدام الأسنان", price: 250 },
  { code: "K00.1", details: "Supernumerary teeth", details_ar: "أسنان زائدة", price: 600 },
  { code: "K00.6", details: "Disturbances in tooth eruption", details_ar: "اضطرابات بزوغ الأسنان", price: 400 },
  { code: "K01.0", details: "Embedded teeth", details_ar: "أسنان منطمرة", price: 900 },
  { code: "K01.1", details: "Impacted teeth", details_ar: "أسنان مطمورة", price: 1200 },
  { code: "K02.0", details: "Caries limited to enamel", details_ar: "تسوس محدود بميناء السن", price: 250 },
  { code: "K02.1", details: "Caries of dentine", details_ar: "تسوس العاج", price: 400 },
  { code: "K02.2", details: "Caries of cementum", details_ar: "تسوس الملاط", price: 450 },
  { code: "K02.3", details: "Arrested dental caries", details_ar: "تسوس سني متوقف", price: 150 },
  { code: "K02.9", details: "Dental caries, unspecified", details_ar: "تسوس سني غير محدد", price: 350 },
  { code: "K03.0", details: "Excessive attrition of teeth", details_ar: "سحل مفرط للأسنان", price: 800 },
  { code: "K03.1", details: "Abrasion of teeth", details_ar: "تآكل الأسنان بالاحتكاك", price: 350 },
  { code: "K03.2", details: "Erosion of teeth", details_ar: "تآكل الأسنان الكيميائي", price: 450 },
  { code: "K04.0", details: "Pulpitis", details_ar: "التهاب لب السن", price: 1200 },
  { code: "K04.1", details: "Necrosis of pulp", details_ar: "تنخر لب السن", price: 1400 },
  { code: "K04.4", details: "Acute apical periodontitis of pulpal origin", details_ar: "التهاب دواعم السن الذروي الحاد منشأ لبي", price: 1500 },
  { code: "K04.5", details: "Chronic apical periodontitis", details_ar: "التهاب دواعم السن الذروي المزمن", price: 1400 },
  { code: "K04.6", details: "Periapical abscess with sinus", details_ar: "خراج ذروي مع ناسور", price: 1600 },
  { code: "K04.7", details: "Periapical abscess without sinus", details_ar: "خراج ذروي بدون ناسور", price: 1500 },
  { code: "K05.0", details: "Acute gingivitis", details_ar: "التهاب اللثة الحاد", price: 200 },
  { code: "K05.1", details: "Chronic gingivitis", details_ar: "التهاب اللثة المزمن", price: 250 },
  { code: "K05.2", details: "Acute periodontitis", details_ar: "التهاب دواعم السن الحاد", price: 500 },
  { code: "K05.3", details: "Chronic periodontitis", details_ar: "التهاب دواعم السن المزمن", price: 600 },
  { code: "K05.4", details: "Periodontosis", details_ar: "تخلخل دواعم السن", price: 700 },
  { code: "K06.0", details: "Gingival recession", details_ar: "انحسار اللثة", price: 1500 },
  { code: "K07.1", details: "Anomalies of jaw-cranial base relationship", details_ar: "شذوذات علاقة الفك بقاعدة الجمجمة", price: 300 },
  { code: "K07.2", details: "Anomalies of dental arch relationship", details_ar: "شذوذات علاقة القوس السني", price: 300 },
  { code: "K07.3", details: "Anomalies of tooth position", details_ar: "شذوذات وضع الأسنان", price: 350 },
  { code: "K08.1", details: "Loss of teeth due to accident, extraction or local periodontal disease", details_ar: "فقدان أسنان بسبب حادث أو قلع أو مرض دواعم موضعي", price: 400 },
  { code: "K08.3", details: "Retained dental root", details_ar: "جذر سني متبقٍ", price: 500 },
  { code: "K08.8", details: "Other specified disorders of teeth and supporting structures", details_ar: "اضطرابات أخرى محددة للأسنان والبنى الداعمة", price: 350 },
  { code: "K09.0", details: "Developmental odontogenic cysts", details_ar: "كيسات سنية المنشأ تطورية", price: 2000 },
  { code: "K10.2", details: "Inflammatory conditions of jaws", details_ar: "حالات التهابية في الفكين", price: 800 },
  { code: "K12.0", details: "Recurrent oral aphthae", details_ar: "قلاع فموي ناكس", price: 150 },
  { code: "K12.1", details: "Other forms of stomatitis", details_ar: "أشكال أخرى من التهاب الفم", price: 200 },
  { code: "K13.0", details: "Diseases of lips", details_ar: "أمراض الشفاه", price: 200 },
  { code: "S02.5", details: "Fracture of tooth", details_ar: "كسر في السن", price: 900 },
];

let uaeDiagnosesSeeded = false;

export async function seedUaeDentalDiagnoses() {
  await ensureDiagnosesColumns();
  let seeded = 0;
  if (!uaeDiagnosesSeeded) {
    for (const row of UAE_DENTAL_DIAGNOSES) {
      try {
        await exec(
          "INSERT INTO diagnoses (code, details, details_ar, price, active) VALUES (?,?,?,?,1)",
          [row.code, row.details, row.details_ar, row.price],
        );
        seeded += 1;
      } catch {
        // Fill default fee only when still unset — do not overwrite clinic prices.
        await exec(
          "UPDATE diagnoses SET price=? WHERE code=? AND (price IS NULL OR price=0)",
          [row.price, row.code],
        );
      }
    }
    uaeDiagnosesSeeded = true;
  }
  const procs = await seedUaeDentalDiagnosisProcedures();
  return { seeded, procedures: procs.seeded };
}

/**
 * Linked procedures (CDT-style codes) for seeded UAE dental diagnoses.
 * Keyed by diagnosis ICD-10 code. Idempotent inserts.
 */
export const UAE_DENTAL_DIAGNOSIS_PROCEDURES: Record<
  string,
  Array<{ code: string; name: string; name_ar: string; price: number }>
> = {
  "K00.0": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D0330", name: "Panoramic radiographic image", name_ar: "صورة شعاعية بانورامية", price: 200 },
  ],
  "K00.1": [
    { code: "D7140", name: "Extraction — erupted tooth", name_ar: "قلع سن بازغ", price: 400 },
    { code: "D7210", name: "Extraction — erupted tooth requiring removal of bone", name_ar: "قلع سن بازغ يتطلب إزالة عظم", price: 700 },
    { code: "D0330", name: "Panoramic radiographic image", name_ar: "صورة شعاعية بانورامية", price: 200 },
  ],
  "K00.6": [
    { code: "D7111", name: "Extraction — coronal remnants", name_ar: "قلع بقايا تاجية", price: 350 },
    { code: "D7220", name: "Removal of impacted tooth — soft tissue", name_ar: "إزالة سن منطمر — أنسجة رخوة", price: 800 },
  ],
  "K01.0": [
    { code: "D7220", name: "Removal of impacted tooth — soft tissue", name_ar: "إزالة سن منطمر — أنسجة رخوة", price: 900 },
    { code: "D7230", name: "Removal of impacted tooth — partially bony", name_ar: "إزالة سن منطمر — عظمي جزئياً", price: 1200 },
    { code: "D7240", name: "Removal of impacted tooth — completely bony", name_ar: "إزالة سن منطمر — عظمي بالكامل", price: 1500 },
  ],
  "K01.1": [
    { code: "D7220", name: "Removal of impacted tooth — soft tissue", name_ar: "إزالة سن منطمر — أنسجة رخوة", price: 900 },
    { code: "D7230", name: "Removal of impacted tooth — partially bony", name_ar: "إزالة سن منطمر — عظمي جزئياً", price: 1200 },
    { code: "D7240", name: "Removal of impacted tooth — completely bony", name_ar: "إزالة سن منطمر — عظمي بالكامل", price: 1600 },
    { code: "D7953", name: "Bone replacement graft for ridge preservation", name_ar: "طعم عظمي للحفاظ على الحافة", price: 1800 },
  ],
  "K02.0": [
    { code: "D1351", name: "Sealant — per tooth", name_ar: "مادة سادة — لكل سن", price: 150 },
    { code: "D2140", name: "Amalgam — one surface, primary or permanent", name_ar: "حشوة ملغم — سطح واحد", price: 250 },
    { code: "D2330", name: "Resin-based composite — one surface, anterior", name_ar: "حشوة مركبة — سطح واحد أمامي", price: 300 },
    { code: "D2391", name: "Resin-based composite — one surface, posterior", name_ar: "حشوة مركبة — سطح واحد خلفي", price: 350 },
  ],
  "K02.1": [
    { code: "D2150", name: "Amalgam — two surfaces", name_ar: "حشوة ملغم — سطحان", price: 350 },
    { code: "D2160", name: "Amalgam — three surfaces", name_ar: "حشوة ملغم — ثلاثة سطوح", price: 450 },
    { code: "D2392", name: "Resin-based composite — two surfaces, posterior", name_ar: "حشوة مركبة — سطحان خلفي", price: 450 },
    { code: "D2393", name: "Resin-based composite — three surfaces, posterior", name_ar: "حشوة مركبة — ثلاثة سطوح خلفي", price: 550 },
    { code: "D2950", name: "Core buildup, including any pins", name_ar: "بناء نواة شامل الدبابيس", price: 400 },
  ],
  "K02.2": [
    { code: "D2392", name: "Resin-based composite — two surfaces, posterior", name_ar: "حشوة مركبة — سطحان خلفي", price: 450 },
    { code: "D2950", name: "Core buildup, including any pins", name_ar: "بناء نواة شامل الدبابيس", price: 400 },
    { code: "D2740", name: "Crown — porcelain/ceramic", name_ar: "تاج — بورسلين/سيراميك", price: 1800 },
  ],
  "K02.3": [
    { code: "D1206", name: "Topical application of fluoride varnish", name_ar: "تطبيق موضعي لورنيش الفلورايد", price: 100 },
    { code: "D1351", name: "Sealant — per tooth", name_ar: "مادة سادة — لكل سن", price: 150 },
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
  ],
  "K02.9": [
    { code: "D2391", name: "Resin-based composite — one surface, posterior", name_ar: "حشوة مركبة — سطح واحد خلفي", price: 350 },
    { code: "D2392", name: "Resin-based composite — two surfaces, posterior", name_ar: "حشوة مركبة — سطحان خلفي", price: 450 },
    { code: "D2330", name: "Resin-based composite — one surface, anterior", name_ar: "حشوة مركبة — سطح واحد أمامي", price: 300 },
  ],
  "K03.0": [
    { code: "D2740", name: "Crown — porcelain/ceramic", name_ar: "تاج — بورسلين/سيراميك", price: 1800 },
    { code: "D2950", name: "Core buildup, including any pins", name_ar: "بناء نواة شامل الدبابيس", price: 400 },
    { code: "D9944", name: "Occlusal guard — hard appliance, full arch", name_ar: "واقي إطباقي — جهاز صلب قوس كامل", price: 900 },
  ],
  "K03.1": [
    { code: "D2330", name: "Resin-based composite — one surface, anterior", name_ar: "حشوة مركبة — سطح واحد أمامي", price: 300 },
    { code: "D2391", name: "Resin-based composite — one surface, posterior", name_ar: "حشوة مركبة — سطح واحد خلفي", price: 350 },
    { code: "D2740", name: "Crown — porcelain/ceramic", name_ar: "تاج — بورسلين/سيراميك", price: 1800 },
  ],
  "K03.2": [
    { code: "D2330", name: "Resin-based composite — one surface, anterior", name_ar: "حشوة مركبة — سطح واحد أمامي", price: 350 },
    { code: "D2962", name: "Labial veneer (porcelain laminate) — laboratory", name_ar: "قشرة شفوية بورسلين — مخبري", price: 1600 },
    { code: "D1206", name: "Topical application of fluoride varnish", name_ar: "تطبيق موضعي لورنيش الفلورايد", price: 100 },
  ],
  "K04.0": [
    { code: "D3310", name: "Endodontic therapy, anterior tooth", name_ar: "علاج لب — سن أمامي", price: 1200 },
    { code: "D3320", name: "Endodontic therapy, premolar tooth", name_ar: "علاج لب — ضاحك", price: 1400 },
    { code: "D3330", name: "Endodontic therapy, molar tooth", name_ar: "علاج لب — طاحن", price: 1800 },
    { code: "D3220", name: "Therapeutic pulpotomy", name_ar: "بتر لب علاجي", price: 500 },
  ],
  "K04.1": [
    { code: "D3310", name: "Endodontic therapy, anterior tooth", name_ar: "علاج لب — سن أمامي", price: 1200 },
    { code: "D3320", name: "Endodontic therapy, premolar tooth", name_ar: "علاج لب — ضاحك", price: 1400 },
    { code: "D3330", name: "Endodontic therapy, molar tooth", name_ar: "علاج لب — طاحن", price: 1800 },
    { code: "D2950", name: "Core buildup, including any pins", name_ar: "بناء نواة شامل الدبابيس", price: 400 },
  ],
  "K04.4": [
    { code: "D3330", name: "Endodontic therapy, molar tooth", name_ar: "علاج لب — طاحن", price: 1800 },
    { code: "D3410", name: "Apicoectomy — anterior", name_ar: "استئصال ذروة — أمامي", price: 1600 },
    { code: "D7510", name: "Incision and drainage of abscess — intraoral soft tissue", name_ar: "شق وتفريغ خراج — أنسجة رخوة داخل الفم", price: 600 },
  ],
  "K04.5": [
    { code: "D3310", name: "Endodontic therapy, anterior tooth", name_ar: "علاج لب — سن أمامي", price: 1200 },
    { code: "D3330", name: "Endodontic therapy, molar tooth", name_ar: "علاج لب — طاحن", price: 1800 },
    { code: "D3410", name: "Apicoectomy — anterior", name_ar: "استئصال ذروة — أمامي", price: 1600 },
    { code: "D3421", name: "Apicoectomy — premolar", name_ar: "استئصال ذروة — ضاحك", price: 1800 },
  ],
  "K04.6": [
    { code: "D7510", name: "Incision and drainage of abscess — intraoral soft tissue", name_ar: "شق وتفريغ خراج — أنسجة رخوة داخل الفم", price: 600 },
    { code: "D3330", name: "Endodontic therapy, molar tooth", name_ar: "علاج لب — طاحن", price: 1800 },
    { code: "D3410", name: "Apicoectomy — anterior", name_ar: "استئصال ذروة — أمامي", price: 1600 },
  ],
  "K04.7": [
    { code: "D7510", name: "Incision and drainage of abscess — intraoral soft tissue", name_ar: "شق وتفريغ خراج — أنسجة رخوة داخل الفم", price: 600 },
    { code: "D3320", name: "Endodontic therapy, premolar tooth", name_ar: "علاج لب — ضاحك", price: 1400 },
    { code: "D3330", name: "Endodontic therapy, molar tooth", name_ar: "علاج لب — طاحن", price: 1800 },
  ],
  "K05.0": [
    { code: "D1110", name: "Prophylaxis — adult", name_ar: "تنظيف وقائي — بالغ", price: 200 },
    { code: "D4346", name: "Scaling in presence of generalized moderate or severe gingival inflammation", name_ar: "تقليح مع التهاب لثوي متوسط أو شديد معمم", price: 350 },
    { code: "D1206", name: "Topical application of fluoride varnish", name_ar: "تطبيق موضعي لورنيش الفلورايد", price: 100 },
  ],
  "K05.1": [
    { code: "D1110", name: "Prophylaxis — adult", name_ar: "تنظيف وقائي — بالغ", price: 200 },
    { code: "D4346", name: "Scaling in presence of generalized moderate or severe gingival inflammation", name_ar: "تقليح مع التهاب لثوي متوسط أو شديد معمم", price: 350 },
    { code: "D4910", name: "Periodontal maintenance", name_ar: "صيانة دواعم السن", price: 300 },
  ],
  "K05.2": [
    { code: "D4341", name: "Periodontal scaling and root planing — four or more teeth per quadrant", name_ar: "تقليح وتسوية جذور — أربعة أسنان فأكثر لكل ربع", price: 600 },
    { code: "D4342", name: "Periodontal scaling and root planing — one to three teeth per quadrant", name_ar: "تقليح وتسوية جذور — سن إلى ثلاثة لكل ربع", price: 400 },
    { code: "D7510", name: "Incision and drainage of abscess — intraoral soft tissue", name_ar: "شق وتفريغ خراج — أنسجة رخوة داخل الفم", price: 600 },
  ],
  "K05.3": [
    { code: "D4341", name: "Periodontal scaling and root planing — four or more teeth per quadrant", name_ar: "تقليح وتسوية جذور — أربعة أسنان فأكثر لكل ربع", price: 600 },
    { code: "D4342", name: "Periodontal scaling and root planing — one to three teeth per quadrant", name_ar: "تقليح وتسوية جذور — سن إلى ثلاثة لكل ربع", price: 400 },
    { code: "D4910", name: "Periodontal maintenance", name_ar: "صيانة دواعم السن", price: 300 },
    { code: "D4240", name: "Gingival flap procedure, including root planing — four or more teeth", name_ar: "شريحة لثوية مع تسوية جذور — أربعة أسنان فأكثر", price: 1500 },
  ],
  "K05.4": [
    { code: "D4341", name: "Periodontal scaling and root planing — four or more teeth per quadrant", name_ar: "تقليح وتسوية جذور — أربعة أسنان فأكثر لكل ربع", price: 600 },
    { code: "D4240", name: "Gingival flap procedure, including root planing — four or more teeth", name_ar: "شريحة لثوية مع تسوية جذور — أربعة أسنان فأكثر", price: 1500 },
    { code: "D4910", name: "Periodontal maintenance", name_ar: "صيانة دواعم السن", price: 300 },
  ],
  "K06.0": [
    { code: "D4270", name: "Pedicle soft tissue graft procedure", name_ar: "طعم أنسجة رخوة سويقي", price: 1800 },
    { code: "D4273", name: "Autogenous connective tissue graft procedure", name_ar: "طعم نسيج ضام ذاتي", price: 2000 },
    { code: "D4342", name: "Periodontal scaling and root planing — one to three teeth per quadrant", name_ar: "تقليح وتسوية جذور — سن إلى ثلاثة لكل ربع", price: 400 },
  ],
  "K07.1": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D0340", name: "2D cephalometric radiographic image", name_ar: "صورة شعاعية سيفالومترية ثنائية الأبعاد", price: 250 },
    { code: "D8090", name: "Comprehensive orthodontic treatment — adult dentition", name_ar: "علاج تقويم شامل — أسنان البالغين", price: 12000 },
  ],
  "K07.2": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D8080", name: "Comprehensive orthodontic treatment — adolescent dentition", name_ar: "علاج تقويم شامل — أسنان المراهقين", price: 10000 },
    { code: "D8090", name: "Comprehensive orthodontic treatment — adult dentition", name_ar: "علاج تقويم شامل — أسنان البالغين", price: 12000 },
  ],
  "K07.3": [
    { code: "D1510", name: "Space maintainer — fixed, unilateral", name_ar: "حافظ مسافة — ثابت أحادي الجانب", price: 600 },
    { code: "D8210", name: "Removable appliance therapy", name_ar: "علاج بجهاز متحرك", price: 2500 },
    { code: "D8090", name: "Comprehensive orthodontic treatment — adult dentition", name_ar: "علاج تقويم شامل — أسنان البالغين", price: 12000 },
  ],
  "K08.1": [
    { code: "D5110", name: "Complete denture — maxillary", name_ar: "طقم أسنان كامل — فك علوي", price: 3500 },
    { code: "D5120", name: "Complete denture — mandibular", name_ar: "طقم أسنان كامل — فك سفلي", price: 3500 },
    { code: "D6010", name: "Surgical placement of implant body: endosteal implant", name_ar: "زرع جسم الغرسة جراحياً: غرسة داخل العظم", price: 4500 },
    { code: "D6058", name: "Abutment supported porcelain/ceramic crown", name_ar: "تاج بورسلين/سيراميك مدعوم بدعامة", price: 2800 },
  ],
  "K08.3": [
    { code: "D7250", name: "Removal of residual tooth roots", name_ar: "إزالة جذور أسنان متبقية", price: 500 },
    { code: "D7140", name: "Extraction — erupted tooth", name_ar: "قلع سن بازغ", price: 400 },
    { code: "D7210", name: "Extraction — erupted tooth requiring removal of bone", name_ar: "قلع سن بازغ يتطلب إزالة عظم", price: 700 },
  ],
  "K08.8": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D9110", name: "Palliative treatment of dental pain — per visit", name_ar: "علاج تلطيفي لألم الأسنان — لكل زيارة", price: 200 },
    { code: "D2391", name: "Resin-based composite — one surface, posterior", name_ar: "حشوة مركبة — سطح واحد خلفي", price: 350 },
  ],
  "K09.0": [
    { code: "D7460", name: "Removal of benign tumor — lesion diameter up to 1.25 cm", name_ar: "إزالة ورم حميد — قطر الآفة حتى 1.25 سم", price: 1500 },
    { code: "D7461", name: "Removal of benign tumor — lesion diameter greater than 1.25 cm", name_ar: "إزالة ورم حميد — قطر الآفة أكبر من 1.25 سم", price: 2200 },
    { code: "D0330", name: "Panoramic radiographic image", name_ar: "صورة شعاعية بانورامية", price: 200 },
  ],
  "K10.2": [
    { code: "D7510", name: "Incision and drainage of abscess — intraoral soft tissue", name_ar: "شق وتفريغ خراج — أنسجة رخوة داخل الفم", price: 600 },
    { code: "D7520", name: "Incision and drainage of abscess — extraoral soft tissue", name_ar: "شق وتفريغ خراج — أنسجة رخوة خارج الفم", price: 900 },
    { code: "D0330", name: "Panoramic radiographic image", name_ar: "صورة شعاعية بانورامية", price: 200 },
  ],
  "K12.0": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D9110", name: "Palliative treatment of dental pain — per visit", name_ar: "علاج تلطيفي لألم الأسنان — لكل زيارة", price: 150 },
  ],
  "K12.1": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D9110", name: "Palliative treatment of dental pain — per visit", name_ar: "علاج تلطيفي لألم الأسنان — لكل زيارة", price: 150 },
  ],
  "K13.0": [
    { code: "D0150", name: "Comprehensive oral evaluation", name_ar: "تقييم فموي شامل", price: 250 },
    { code: "D9110", name: "Palliative treatment of dental pain — per visit", name_ar: "علاج تلطيفي لألم الأسنان — لكل زيارة", price: 150 },
  ],
  "S02.5": [
    { code: "D2330", name: "Resin-based composite — one surface, anterior", name_ar: "حشوة مركبة — سطح واحد أمامي", price: 350 },
    { code: "D2950", name: "Core buildup, including any pins", name_ar: "بناء نواة شامل الدبابيس", price: 400 },
    { code: "D2740", name: "Crown — porcelain/ceramic", name_ar: "تاج — بورسلين/سيراميك", price: 1800 },
    { code: "D7111", name: "Extraction — coronal remnants", name_ar: "قلع بقايا تاجية", price: 400 },
  ],
};

let uaeDiagnosisProceduresSeeded = false;

export async function seedUaeDentalDiagnosisProcedures() {
  if (uaeDiagnosisProceduresSeeded) return { seeded: 0 };
  await ensureDiagnosisProceduresTable();
  const dxRows = await q<{ id: number; code: string }>(
    "SELECT id, code FROM diagnoses",
  );
  const idByCode = new Map(dxRows.map((r) => [r.code, r.id]));
  let seeded = 0;
  for (const [dxCode, procs] of Object.entries(UAE_DENTAL_DIAGNOSIS_PROCEDURES)) {
    const diagnosisId = idByCode.get(dxCode);
    if (!diagnosisId) continue;
    for (let i = 0; i < procs.length; i++) {
      const p = procs[i];
      try {
        await exec(
          `INSERT INTO diagnosis_procedures
             (diagnosis_id, code, name, name_ar, price, active, sort_order)
           VALUES (?,?,?,?,?,1,?)`,
          [diagnosisId, p.code, p.name, p.name_ar, p.price, i],
        );
        seeded += 1;
      } catch {
        /* already linked */
      }
    }
  }
  uaeDiagnosisProceduresSeeded = true;
  return { seeded };
}

/** Ensure doctor schedule / leave tables exist on older installs. */
let doctorScheduleTablesReady = false;

export async function ensureDoctorScheduleTables() {
  if (doctorScheduleTablesReady) return;
  await exec(`CREATE TABLE IF NOT EXISTS doctor_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dentist_id INT NOT NULL,
    day_of_week TINYINT NOT NULL COMMENT '0=Sun .. 6=Sat',
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_doctor_day (dentist_id, day_of_week),
    INDEX idx_ds_dentist (dentist_id),
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await exec(`CREATE TABLE IF NOT EXISTS doctor_leave (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dentist_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(200) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dl_dentist (dentist_id),
    INDEX idx_dl_dates (start_date, end_date),
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  doctorScheduleTablesReady = true;
}

/** Ensure role_page_access exists and is seeded with defaults when empty. */
let rolePageAccessReady = false;

export async function ensureRolePageAccess() {
  await exec(`CREATE TABLE IF NOT EXISTS role_page_access (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role ENUM('admin','dentist','receptionist','accountant','inventory') NOT NULL,
    page_key VARCHAR(64) NOT NULL,
    allowed TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_role_page (role, page_key),
    INDEX idx_rpa_role (role)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const { APP_PAGES, defaultRolesForPage, SYSTEM_ROLES } = await import("./page-access");
  const existing = await q<{ role: string; page_key: string }>(
    "SELECT role, page_key FROM role_page_access",
  );
  const have = new Set(existing.map((r) => `${r.role}:${r.page_key}`));
  const values: Array<[string, string, number]> = [];
  for (const page of APP_PAGES) {
    const allowed = new Set(defaultRolesForPage(page));
    for (const role of SYSTEM_ROLES) {
      const key = `${role}:${page.key}`;
      if (!have.has(key)) {
        values.push([role, page.key, allowed.has(role) ? 1 : 0]);
      }
    }
  }
  if (values.length) {
    const placeholders = values.map(() => "(?,?,?)").join(",");
    await exec(
      `INSERT INTO role_page_access (role, page_key, allowed) VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE page_key=page_key`,
      values.flat(),
    );
  }
  rolePageAccessReady = true;
}

export async function initSchema(options?: { adminPassword?: string }) {
  for (const stmt of STATEMENTS) {
    await exec(stmt);
  }
  await ensureTreatmentColumns();
  await ensurePatientColumns();
  await ensureEmployeeColumns();
  await ensureDoctorScheduleTables();
  await ensureDohClaimColumns();
  await ensureDiagnosesColumns();
  await ensureDiagnosisProceduresTable();
  await ensureClinicalMaterialsTable();
  await seedClinicalMaterials();
  await ensureRolePageAccess();
  await ensureHrTables();
  // Seed default admin
  const existing = await q<{ c: number }>("SELECT COUNT(*) as c FROM users");
  let seeded: { username: string } | null = null;
  if (Number(existing[0]?.c ?? 0) === 0) {
    if (!options?.adminPassword) {
      throw new Error("Admin password is required for initial setup");
    }
    const password = options.adminPassword;
    const hash = await hashPassword(password);
    const adminUser = await exec(
      `INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, 'admin')`,
      ["admin", hash, "System Administrator"],
    );
    await exec(
      `INSERT INTO employees (full_name, role, department, status, user_id)
       VALUES ('System Administrator', 'Administrator', 'Administration', 'active', ?)`,
      [adminUser.insertId],
    );
    seeded = { username: "admin" };
  } else {
    await ensureAdminEmployeeProfiles();
  }
  // Seed default job roles when empty
  const [{ c: roleCount }] = await q<{ c: number }>("SELECT COUNT(*) as c FROM job_roles");
  if (Number(roleCount) === 0) {
    await exec(
      `INSERT INTO job_roles (name, active) VALUES
       ('Administrator',1),('Dentist',1),('Receptionist',1),('Nurse',1),('Hygienist',1),('Accountant',1),('Inventory',1)`,
    );
  } else {
    try {
      await exec(`INSERT IGNORE INTO job_roles (name, active) VALUES ('Administrator', 1)`);
    } catch { /* ignore */ }
  }
  // Seed default specialties when empty
  const [{ c: specialtyCount }] = await q<{ c: number }>("SELECT COUNT(*) as c FROM specialties");
  if (Number(specialtyCount) === 0) {
    await exec(
      `INSERT INTO specialties (name, active) VALUES
       ('General Dentistry',1),('Orthodontics',1),('Endodontics',1),('Periodontics',1),
       ('Oral Surgery',1),('Prosthodontics',1),('Pediatric Dentistry',1),('Cosmetic Dentistry',1)`,
    );
  }
  // Seed UAE dental ICD-10 diagnoses when empty
  await seedUaeDentalDiagnoses();
  await seedShafafiyaDefaults();
  return { ok: true, tables: STATEMENTS.length, seeded };
}

export async function ping() {
  const conn = await getPool().getConnection();
  try {
    await conn.ping();
    return { ok: true };
  } finally {
    conn.release();
  }
}

// Reverse dependency order for safe drop.
export const SCHEMA_TABLES_DROP_ORDER = [
  "notification_log",
  "audit_logs",
  "role_page_access",
  "employee_documents",
  "attendance",
  "leave_encashment_requests",
  "leave_ledger",
  "leave_balances",
  "employee_leave_entitlements",
  "leave_policy",
  "leave_requests",
  "leave_types",
  "sessions",
  "users",
  "claim_treatments",
  "insurance_claims",
  "clinic_settings",
  "insurance_providers",
  "stock_movements",
  "purchase_order_items",
  "purchase_orders",
  "clinical_material_stock_map",
  "treatment_prescriptions",
  "treatment_templates",
  "diagnosis_procedures",
  "diagnoses",
  "clinical_materials",
  "specialties",
  "job_roles",
  "payroll",
  "inventory_items",
  "suppliers",
  "invoice_items",
  "invoice_payments",
  "invoices",
  "treatment_files",
  "treatments",
  "treatment_plans",
  "doctor_leave",
  "doctor_schedules",
  "appointments",
  "employees",
  "patients",
];

export async function rollbackSchema() {
  // Guarded by admin role at the server-fn layer.
  await exec("SET FOREIGN_KEY_CHECKS=0");
  try {
    for (const t of SCHEMA_TABLES_DROP_ORDER) {
      await exec(`DROP TABLE IF EXISTS ${t}`);
    }
  } finally {
    await exec("SET FOREIGN_KEY_CHECKS=1");
  }
  return { ok: true, dropped: SCHEMA_TABLES_DROP_ORDER.length };
}

export async function getMigrationStatus() {
  const expected = [
    "patients","employees","appointments","treatments","invoices","invoice_items",
    "suppliers","inventory_items","purchase_orders","purchase_order_items","stock_movements","payroll","users","sessions","role_page_access",
    "leave_types","leave_requests","leave_policy","employee_leave_entitlements",
    "leave_balances","leave_ledger","leave_encashment_requests",
    "attendance","employee_documents",
    "clinic_settings","insurance_providers",
    "insurance_claims","claim_treatments","audit_logs","notification_log","job_roles","specialties","diagnoses",
    "diagnosis_procedures","clinical_materials","treatment_templates","treatment_prescriptions",
    "clinical_material_stock_map","treatment_files","treatment_plans","doctor_schedules","doctor_leave",
  ];
  const placeholders = expected.map(() => "?").join(",");
  const rows = await q<{ name: string }>(
    `SELECT TABLE_NAME as name FROM information_schema.tables
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
    expected,
  );
  const present = new Set(rows.map((r) => r.name.toLowerCase()));
  return {
    tables: expected.map((t) => ({ name: t, present: present.has(t) })),
    initialized: expected.every((t) => present.has(t)),
  };
}

export async function seedDemo() {
  // Idempotent-ish demo data. Skips inserts when the target table already
  // has non-seed rows (so real data is never mixed with the demo payload).
  const [{ c: patientCount }] = await q<{ c: number }>("SELECT COUNT(*) as c FROM patients");
  if (Number(patientCount) > 0) return { ok: true, skipped: true, reason: "data_exists" };

  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      `INSERT INTO employees (full_name, role, specialty, phone, salary, hire_date, status)
       VALUES ('Dr. Sara Nassar','dentist','Endodontics','+971500000001',18000,'2023-01-15','active'),
              ('Dr. Omar Habib','dentist','Orthodontics','+971500000002',22000,'2022-05-01','active'),
              ('Layla Kassab','receptionist',NULL,'+971500000003',6000,'2024-02-01','active')`,
    );
    await conn.execute(
      `INSERT INTO patients (file_no, full_name, full_name_ar, gender, dob, phone, email, nationality)
       VALUES ('P10000001','Ahmed Al Marri','أحمد المري','male','1985-06-12','+971501111111','ahmed@example.com','AE'),
              ('P10000002','Fatima Zahra','فاطمة الزهراء','female','1992-03-08','+971502222222','fatima@example.com','MA'),
              ('P10000003','John Smith',NULL,'male','1978-11-24','+971503333333','john@example.com','GB')`,
    );
    await conn.execute(
      `INSERT INTO suppliers (name, contact_person, phone, email)
       VALUES ('DentalCo UAE','Rami Khoury','+97144000001','sales@dentalco.ae'),
              ('MedSupply Gulf','Nina Farah','+97144000002','orders@medsupply.gulf')`,
    );
    await conn.execute(
      `INSERT INTO inventory_items (sku, name, category, unit, quantity, reorder_level, cost, supplier_id)
       VALUES ('CMP-001','Composite Resin A2','Restorative','g',80,20,3.50,1),
              ('ANE-002','Lidocaine 2% Cartridge','Anesthetic','pcs',12,25,1.20,2),
              ('GLV-003','Nitrile Gloves M','PPE','box',40,10,18.00,2)`,
    );
    await conn.commit();
    return { ok: true, skipped: false, inserted: { employees: 3, patients: 3, suppliers: 2, inventory: 3 } };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

/** Tables in dependency order for inserts (parents before children). */
export function getSchemaTablesInsertOrder(): readonly string[] {
  return [...SCHEMA_TABLES_DROP_ORDER].reverse();
}

/** Alias for drop order used by backup/restore. */
export function getSchemaTablesDropOrder(): readonly string[] {
  return SCHEMA_TABLES_DROP_ORDER;
}

/** CREATE TABLE statements — source of truth for docs/mysql-schema.sql. */
export function getSchemaCreateStatements(): readonly string[] {
  return STATEMENTS;
}

/** Full SQL document for manual schema bootstrap. */
export function exportSchemaSqlDocument(): string {
  const header = `-- =========================================================================
-- Dental Clinic Management System (DCMS) — Full MySQL schema
-- AUTO-SYNCED from src/lib/schema.server.ts — do not edit manually.
-- Target: MySQL 8.0+ (InnoDB / utf8mb4)
--
--   CREATE DATABASE dcms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   mysql -u <user> -p dcms < docs/mysql-schema.sql
-- =========================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

`;
  return header + STATEMENTS.map((s) => s.trim() + ";\n").join("\n");
}

