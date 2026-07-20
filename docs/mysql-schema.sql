-- =========================================================================
-- Dental Clinic Management System (DCMS) — Full MySQL schema
-- AUTO-SYNCED from src/lib/schema.server.ts — do not edit manually.
-- Target: MySQL 8.0+ (InnoDB / utf8mb4)
--
--   CREATE DATABASE dcms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   mysql -u <user> -p dcms < docs/mysql-schema.sql
-- =========================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS patients (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS employees (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS job_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_job_role_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS specialties (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_specialty_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS clinical_materials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    name_ar VARCHAR(200) NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_clinical_material_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS diagnoses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    details TEXT NOT NULL,
    details_ar TEXT NULL,
    price DECIMAL(12,2) DEFAULT 0,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_diag_code (code)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS diagnosis_procedures (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS appointments (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS doctor_schedules (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS doctor_leave (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dentist_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason VARCHAR(200) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dl_dentist (dentist_id),
    INDEX idx_dl_dates (start_date, end_date),
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS treatments (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS treatment_files (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS treatment_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    name_ar VARCHAR(160) NULL,
    specialty VARCHAR(80) NULL,
    description TEXT NULL,
    items_json JSON NOT NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS treatment_prescriptions (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS clinical_material_stock_map (
    id INT AUTO_INCREMENT PRIMARY KEY,
    clinical_material_id INT NOT NULL,
    inventory_item_id INT NOT NULL,
    qty_per_use DECIMAL(12,2) DEFAULT 1,
    UNIQUE KEY uq_mat_stock (clinical_material_id, inventory_item_id),
    FOREIGN KEY (clinical_material_id) REFERENCES clinical_materials(id) ON DELETE CASCADE,
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS claim_treatments (
    claim_id INT NOT NULL,
    treatment_id INT NOT NULL,
    PRIMARY KEY (claim_id, treatment_id),
    FOREIGN KEY (claim_id) REFERENCES insurance_claims(id) ON DELETE CASCADE,
    FOREIGN KEY (treatment_id) REFERENCES treatments(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invoices (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invoice_items (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS suppliers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(120),
    phone VARCHAR(32),
    email VARCHAR(160),
    address TEXT,
    trn VARCHAR(40),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS inventory_items (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payroll (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(80) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    role ENUM('admin','dentist','receptionist','accountant','inventory') NOT NULL DEFAULT 'receptionist',
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id INT NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sess_exp (expires_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS role_page_access (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role ENUM('admin','dentist','receptionist','accountant','inventory') NOT NULL,
    page_key VARCHAR(64) NOT NULL,
    allowed TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_role_page (role, page_key),
    INDEX idx_rpa_role (role)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS clinic_settings (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS insurance_providers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL UNIQUE,
    doh_payer_id VARCHAR(40) NULL,
    receiver_id VARCHAR(40) NULL,
    active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ins_prov_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS insurance_claims (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS audit_logs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notification_log (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
