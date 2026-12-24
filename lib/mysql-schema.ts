import type { Pool, RowDataPacket } from 'mysql2/promise';
import {
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_INSTITUTIONS,
  INITIAL_LOCATIONS,
  INITIAL_QUOTATIONS,
  INITIAL_ROLES,
  INITIAL_STAFF,
  INITIAL_VISITS,
} from './seed';
import { getMysqlPool, hashStaffPassword } from './mysql';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS locations (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    city VARCHAR(120) NOT NULL,
    zone_code VARCHAR(40) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS roles (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(300) NOT NULL DEFAULT '',
    default_designation VARCHAR(60) NOT NULL DEFAULT 'Executive',
    is_system TINYINT(1) NOT NULL DEFAULT 0,
    permissions JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_roles_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS staff (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    initials VARCHAR(8) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(80) NOT NULL,
    role_id VARCHAR(64) NULL,
    reporting_designation VARCHAR(60) NULL,
    reporting_manager_id VARCHAR(64) NULL,
    location_ids JSON NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    baseline_assigned INT NOT NULL DEFAULT 0,
    baseline_visits INT NOT NULL DEFAULT 0,
    baseline_quotes_value DECIMAL(14,2) NOT NULL DEFAULT 0,
    baseline_quotes_count INT NOT NULL DEFAULT 0,
    baseline_orders INT NOT NULL DEFAULT 0,
    baseline_closed INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_staff_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS institutions (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    subtitle VARCHAR(180) NULL,
    location_id VARCHAR(64) NOT NULL,
    address VARCHAR(300) NOT NULL,
    contact_person VARCHAR(160) NOT NULL,
    designation VARCHAR(120) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    gstin VARCHAR(32) NULL,
    state VARCHAR(100) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Open',
    closed_by_staff_id VARCHAR(64) NULL,
    closed_at VARCHAR(20) NULL,
    principal_name VARCHAR(160) NULL,
    principal_mobile VARCHAR(40) NULL,
    hods JSON NULL,
    student_counts JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_institutions_location (location_id),
    INDEX idx_institutions_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS visits (
    id VARCHAR(64) PRIMARY KEY,
    visit_code VARCHAR(32) NOT NULL,
    institution_id VARCHAR(64) NOT NULL,
    staff_id VARCHAR(64) NOT NULL,
    location_id VARCHAR(64) NOT NULL,
    visit_date VARCHAR(20) NOT NULL,
    time_label VARCHAR(20) NOT NULL,
    punch_lat DECIMAL(10,6) NOT NULL,
    punch_lng DECIMAL(10,6) NOT NULL,
    gps_verified TINYINT(1) NOT NULL DEFAULT 1,
    is_outside_meeting TINYINT(1) NOT NULL DEFAULT 0,
    meeting_place_note VARCHAR(300) NULL,
    address_override VARCHAR(300) NULL,
    contact_person VARCHAR(160) NOT NULL,
    contact_mobile VARCHAR(40) NOT NULL,
    contact_designation VARCHAR(120) NOT NULL,
    discussion TEXT NOT NULL,
    focus_products JSON NOT NULL,
    final_discussion TEXT NOT NULL,
    next_visit_date VARCHAR(20) NOT NULL DEFAULT '',
    order_status VARCHAR(32) NOT NULL DEFAULT 'no_order',
    quotation_id VARCHAR(64) NULL,
    order_no VARCHAR(40) NULL,
    principal_name VARCHAR(160) NULL,
    principal_mobile VARCHAR(40) NULL,
    hods JSON NULL,
    student_counts JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_visits_date (visit_date),
    INDEX idx_visits_next_date (next_visit_date),
    INDEX idx_visits_institution (institution_id),
    INDEX idx_visits_staff (staff_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS quotations (
    id VARCHAR(64) PRIMARY KEY,
    quote_no VARCHAR(64) NOT NULL,
    quote_date VARCHAR(20) NOT NULL,
    valid_until VARCHAR(20) NOT NULL,
    reference VARCHAR(120) NOT NULL DEFAULT '',
    prepared_by VARCHAR(160) NOT NULL DEFAULT '',
    prepared_by_staff_id VARCHAR(64) NULL,
    institution_id VARCHAR(64) NULL,
    visit_id VARCHAR(64) NULL,
    customer_name VARCHAR(220) NOT NULL DEFAULT '',
    customer_gstin VARCHAR(32) NOT NULL DEFAULT '',
    customer_address VARCHAR(300) NOT NULL DEFAULT '',
    customer_phone VARCHAR(40) NOT NULL DEFAULT '',
    customer_state VARCHAR(100) NOT NULL DEFAULT '',
    items JSON NOT NULL,
    other_charges DECIMAL(14,2) NOT NULL DEFAULT 0,
    dispatch_time VARCHAR(200) NOT NULL DEFAULT '',
    payment_terms VARCHAR(220) NOT NULL DEFAULT '',
    terms_conditions TEXT NOT NULL,
    bank_snapshot JSON NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'Draft',
    order_no VARCHAR(40) NULL,
    order_confirmed_at VARCHAR(20) NULL,
    order_stage VARCHAR(32) NULL,
    order_stage_updated_at VARCHAR(20) NULL,
    order_notes VARCHAR(500) NULL,
    deleted_at VARCHAR(32) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_quotations_status (status),
    INDEX idx_quotations_institution (institution_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS company_settings (
    id TINYINT PRIMARY KEY,
    company_name VARCHAR(180) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    gstin VARCHAR(32) NOT NULL,
    address VARCHAR(300) NOT NULL,
    logo_filename VARCHAR(180) NOT NULL,
    logo_data_url MEDIUMTEXT NULL,
    bank_name VARCHAR(120) NOT NULL,
    bank_branch VARCHAR(160) NOT NULL,
    bank_account_no VARCHAR(64) NOT NULL,
    bank_ifsc VARCHAR(32) NOT NULL,
    mandatory_payment_note VARCHAR(255) NOT NULL,
    default_dispatch_time VARCHAR(200) NOT NULL,
    default_payment_terms VARCHAR(220) NOT NULL,
    default_terms_conditions TEXT NOT NULL,
    last_updated VARCHAR(40) NOT NULL,
    last_updated_by VARCHAR(120) NOT NULL,
    student_streams JSON NULL,
    visit_field_rules JSON NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS app_counters (
    name VARCHAR(64) PRIMARY KEY,
    value INT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS admin_auth (
    id TINYINT PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

async function seedIfEmpty(pool: Pool) {
  const [locCountRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM locations');
  const locCount = Number(locCountRows[0]?.cnt ?? 0);

  if (locCount === 0) {
    for (const loc of INITIAL_LOCATIONS) {
      await pool.execute(
        'INSERT IGNORE INTO locations (id, name, city, zone_code) VALUES (?, ?, ?, ?)',
        [loc.id, loc.name, loc.city, loc.zoneCode]
      );
    }
  }

  const [roleCountRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM roles');
  if (Number(roleCountRows[0]?.cnt ?? 0) === 0) {
    for (const r of INITIAL_ROLES) {
      await pool.execute(
        `INSERT IGNORE INTO roles (id, name, description, default_designation, is_system, permissions)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          r.name,
          r.description,
          r.defaultDesignation,
          r.isSystem ? 1 : 0,
          JSON.stringify(r.permissions),
        ]
      );
    }
  }

  const [staffCountRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM staff');
  if (Number(staffCountRows[0]?.cnt ?? 0) === 0) {
    for (const s of INITIAL_STAFF) {
      await pool.execute(
        `INSERT IGNORE INTO staff
          (id, name, initials, phone, email, password_hash, role, location_ids, active,
           baseline_assigned, baseline_visits, baseline_quotes_value, baseline_quotes_count, baseline_orders, baseline_closed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id,
          s.name,
          s.initials,
          s.phone,
          s.email,
          hashStaffPassword(s.password || 'NetsField@2026'),
          s.role,
          JSON.stringify(s.locationIds),
          s.active ? 1 : 0,
          s.baselineAssigned ?? 0,
          s.baselineVisits ?? 0,
          s.baselineQuotesValue ?? 0,
          s.baselineQuotesCount ?? 0,
          s.baselineOrders ?? 0,
          s.baselineClosed ?? 0,
        ]
      );
    }
  }

  const [instCountRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM institutions');
  if (Number(instCountRows[0]?.cnt ?? 0) === 0) {
    for (const inst of INITIAL_INSTITUTIONS) {
      await pool.execute(
        `INSERT IGNORE INTO institutions
          (id, name, subtitle, location_id, address, contact_person, designation, phone, gstin, state, status, closed_by_staff_id, closed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          inst.id,
          inst.name,
          inst.subtitle ?? null,
          inst.locationId,
          inst.address,
          inst.contactPerson,
          inst.designation,
          inst.phone,
          inst.gstin ?? null,
          inst.state ?? null,
          inst.status,
          inst.closedByStaffId ?? null,
          inst.closedAt ?? null,
        ]
      );
    }
  }

  const [visitCountRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM visits');
  if (Number(visitCountRows[0]?.cnt ?? 0) === 0) {
    for (const v of INITIAL_VISITS) {
      await pool.execute(
        `INSERT IGNORE INTO visits
          (id, visit_code, institution_id, staff_id, location_id, visit_date, time_label,
           punch_lat, punch_lng, gps_verified, is_outside_meeting, meeting_place_note, address_override,
           contact_person, contact_mobile, contact_designation, discussion, focus_products, final_discussion,
           next_visit_date, order_status, quotation_id, order_no)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          v.id,
          v.visitCode,
          v.institutionId,
          v.staffId,
          v.locationId,
          v.date,
          v.timeLabel,
          v.punchLat,
          v.punchLng,
          v.gpsVerified ? 1 : 0,
          v.isOutsideMeeting ? 1 : 0,
          v.meetingPlaceNote ?? null,
          v.addressOverride ?? null,
          v.contactPerson,
          v.contactMobile,
          v.contactDesignation,
          v.discussion,
          JSON.stringify(v.focusProducts),
          v.finalDiscussion,
          v.nextVisitDate || '',
          v.orderStatus,
          v.quotationId ?? null,
          v.orderNo ?? null,
        ]
      );
    }
  }

  const [quoteCountRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM quotations');
  if (Number(quoteCountRows[0]?.cnt ?? 0) === 0) {
    for (const q of INITIAL_QUOTATIONS) {
      await pool.execute(
        `INSERT IGNORE INTO quotations
          (id, quote_no, quote_date, valid_until, reference, prepared_by, prepared_by_staff_id,
           institution_id, visit_id, customer_name, customer_gstin, customer_address, customer_phone, customer_state,
           items, other_charges, dispatch_time, payment_terms, terms_conditions, bank_snapshot,
           status, order_no, order_confirmed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          q.id,
          q.quoteNo,
          q.date,
          q.validUntil,
          q.reference,
          q.preparedBy,
          q.preparedByStaffId ?? null,
          q.institutionId ?? null,
          q.visitId ?? null,
          q.customerName,
          q.customerGstin,
          q.customerAddress,
          q.customerPhone,
          q.customerState,
          JSON.stringify(q.items),
          q.otherCharges,
          q.dispatchTime,
          q.paymentTerms,
          q.termsConditions,
          JSON.stringify(q.bankSnapshot),
          q.status,
          q.orderNo ?? null,
          q.orderConfirmedAt ?? null,
        ]
      );
    }
  }

  const [settingsCountRows] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM company_settings WHERE id = 1'
  );
  if (Number(settingsCountRows[0]?.cnt ?? 0) === 0) {
    const cs = DEFAULT_COMPANY_SETTINGS;
    await pool.execute(
      `INSERT IGNORE INTO company_settings
        (id, company_name, phone, gstin, address, logo_filename, logo_data_url,
         bank_name, bank_branch, bank_account_no, bank_ifsc, mandatory_payment_note,
         default_dispatch_time, default_payment_terms, default_terms_conditions, last_updated, last_updated_by,
         student_streams, visit_field_rules)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cs.companyName,
        cs.phone,
        cs.gstin,
        cs.address,
        cs.logoFilename,
        cs.logoDataUrl ?? null,
        cs.bankName,
        cs.bankBranch,
        cs.bankAccountNo,
        cs.bankIfsc,
        cs.mandatoryPaymentNote,
        cs.defaultDispatchTime,
        cs.defaultPaymentTerms,
        cs.defaultTermsConditions,
        cs.lastUpdated,
        cs.lastUpdatedBy,
        JSON.stringify(cs.studentStreams),
        JSON.stringify(cs.visitFieldRules),
      ]
    );
  }

  const defaultCounters: Array<[string, number]> = [
    ['nextQuoteNum', 1001],
    ['nextOrderNum', 1001],
    ['nextVisitNum', 1001],
  ];
  for (const [name, value] of defaultCounters) {
    await pool.execute(
      'INSERT IGNORE INTO app_counters (name, value) VALUES (?, ?)',
      [name, value]
    );
  }
}

async function ensureColumnsExist(pool: Pool) {
  const migrations: Array<{ table: string; column: string; ddl: string }> = [
    { table: 'staff', column: 'role_id', ddl: 'VARCHAR(64) NULL' },
    { table: 'staff', column: 'reporting_designation', ddl: 'VARCHAR(60) NULL' },
    { table: 'staff', column: 'reporting_manager_id', ddl: 'VARCHAR(64) NULL' },
    { table: 'institutions', column: 'principal_name', ddl: 'VARCHAR(160) NULL' },
    { table: 'institutions', column: 'principal_mobile', ddl: 'VARCHAR(40) NULL' },
    { table: 'institutions', column: 'hods', ddl: 'JSON NULL' },
    { table: 'institutions', column: 'student_counts', ddl: 'JSON NULL' },
    { table: 'visits', column: 'principal_name', ddl: 'VARCHAR(160) NULL' },
    { table: 'visits', column: 'principal_mobile', ddl: 'VARCHAR(40) NULL' },
    { table: 'visits', column: 'hods', ddl: 'JSON NULL' },
    { table: 'visits', column: 'student_counts', ddl: 'JSON NULL' },
    { table: 'company_settings', column: 'student_streams', ddl: 'JSON NULL' },
    { table: 'company_settings', column: 'visit_field_rules', ddl: 'JSON NULL' },
    { table: 'quotations', column: 'order_stage', ddl: 'VARCHAR(32) NULL' },
    { table: 'quotations', column: 'order_stage_updated_at', ddl: 'VARCHAR(20) NULL' },
    { table: 'quotations', column: 'order_notes', ddl: 'VARCHAR(500) NULL' },
    { table: 'quotations', column: 'deleted_at', ddl: 'VARCHAR(32) NULL' },
  ];

  for (const m of migrations) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [m.table, m.column]
    );
    if (Number(rows[0]?.cnt ?? 0) === 0) {
      await pool.execute(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.ddl}`);
    }
  }
}

export async function ensureMysqlSchema(): Promise<void> {
  if (globalThis.__netsMysqlInitialized) return;
  const pool = getMysqlPool();
  for (const stmt of SCHEMA_STATEMENTS) {
    await pool.execute(stmt);
  }
  await ensureColumnsExist(pool);
  await seedIfEmpty(pool);
  globalThis.__netsMysqlInitialized = true;
}
