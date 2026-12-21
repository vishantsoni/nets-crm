-- NETS Field CRM - MySQL Schema (utf8mb4)
-- Import this file via phpMyAdmin or let the app auto-create tables on first connection.
-- Do NOT store database credentials in this file.

CREATE TABLE IF NOT EXISTS locations (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  city VARCHAR(120) NOT NULL,
  zone_code VARCHAR(40) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS staff (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  initials VARCHAR(8) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(80) NOT NULL,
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS institutions (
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
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_institutions_location (location_id),
  INDEX idx_institutions_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visits (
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
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_visits_date (visit_date),
  INDEX idx_visits_next_date (next_visit_date),
  INDEX idx_visits_institution (institution_id),
  INDEX idx_visits_staff (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quotations (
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
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_quotations_status (status),
  INDEX idx_quotations_institution (institution_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS company_settings (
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
  last_updated_by VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_counters (
  name VARCHAR(64) PRIMARY KEY,
  value INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_auth (
  id TINYINT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
