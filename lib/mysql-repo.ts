import type { RowDataPacket } from 'mysql2/promise';
import {
  BankSnapshot,
  CompanySettings,
  CustomRole,
  HodEntry,
  Institution,
  LocationZone,
  Quotation,
  QuotationLineItem,
  ReportingDesignation,
  RolePermissions,
  StaffMember,
  StudentStreamEntry,
  VisitFieldRules,
  VisitRecord,
} from './types';
import { DEFAULT_COMPANY_SETTINGS } from './seed';
import { getMysqlPool, parseJsonArray, parseJsonObject } from './mysql';
import { normalizeRolePermissions } from './permissions';

export interface CrmBootstrapPayload {
  roles: CustomRole[];
  staff: StaffMember[];
  locations: LocationZone[];
  institutions: Institution[];
  visits: VisitRecord[];
  quotations: Quotation[];
  companySettings: CompanySettings;
  nextQuoteNum: number;
  nextOrderNum: number;
  nextVisitNum: number;
}

export async function loadAllCrmData(): Promise<CrmBootstrapPayload> {
  const pool = getMysqlPool();

  const [roleRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, name, description, default_designation, is_system, permissions FROM roles ORDER BY created_at ASC, id ASC'
  );
  const [locationRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, name, city, zone_code FROM locations ORDER BY created_at ASC, id ASC'
  );
  // Explicitly omit password_hash from API reads
  const [staffRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, name, initials, phone, email, role, role_id, reporting_designation, reporting_manager_id, location_ids, active,
            baseline_assigned, baseline_visits, baseline_quotes_value, baseline_quotes_count, baseline_orders, baseline_closed
     FROM staff ORDER BY created_at DESC, id ASC`
  );
  const [institutionRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, name, subtitle, location_id, address, contact_person, designation, phone,
            gstin, state, status, closed_by_staff_id, closed_at,
            principal_name, principal_mobile, hods, student_counts
     FROM institutions ORDER BY created_at DESC, id ASC`
  );
  const [visitRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, visit_code, institution_id, staff_id, location_id, visit_date, time_label,
            punch_lat, punch_lng, gps_verified, is_outside_meeting, meeting_place_note, address_override,
            contact_person, contact_mobile, contact_designation, discussion, focus_products, final_discussion,
            next_visit_date, order_status, quotation_id, order_no,
            principal_name, principal_mobile, hods, student_counts
     FROM visits ORDER BY created_at DESC, visit_date DESC, id DESC`
  );
  const [quotationRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, quote_no, quote_date, valid_until, reference, prepared_by, prepared_by_staff_id,
            institution_id, visit_id, customer_name, customer_gstin, customer_address, customer_phone, customer_state,
            items, other_charges, dispatch_time, payment_terms, terms_conditions, bank_snapshot,
            status, order_no, order_confirmed_at,
            order_stage, order_stage_updated_at, order_notes, deleted_at
     FROM quotations ORDER BY created_at DESC, id DESC`
  );
  const [settingsRows] = await pool.execute<RowDataPacket[]>(
    `SELECT company_name, phone, gstin, address, logo_filename, logo_data_url,
            bank_name, bank_branch, bank_account_no, bank_ifsc, mandatory_payment_note,
            default_dispatch_time, default_payment_terms, default_terms_conditions, last_updated, last_updated_by,
            student_streams, visit_field_rules
     FROM company_settings WHERE id = 1 LIMIT 1`
  );
  const [counterRows] = await pool.execute<RowDataPacket[]>(
    'SELECT name, value FROM app_counters'
  );

  const locations: LocationZone[] = locationRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    city: String(r.city),
    zoneCode: String(r.zone_code),
  }));

  const roles: CustomRole[] = roleRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    defaultDesignation: String(r.default_designation || 'Executive') as ReportingDesignation,
    isSystem: Boolean(r.is_system),
    permissions: normalizeRolePermissions(
      parseJsonObject<Partial<RolePermissions>>(r.permissions, {})
    ),
  }));

  const staff: StaffMember[] = staffRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    initials: String(r.initials),
    phone: String(r.phone),
    email: String(r.email),
    password: '', // Never returned from server
    role: String(r.role || 'Field Sales Executive'),
    roleId: r.role_id ? String(r.role_id) : undefined,
    reportingDesignation: r.reporting_designation
      ? (String(r.reporting_designation) as ReportingDesignation)
      : 'Executive',
    reportingManagerId: r.reporting_manager_id ? String(r.reporting_manager_id) : undefined,
    locationIds: parseJsonArray<string>(r.location_ids, []),
    active: Boolean(r.active),
    baselineAssigned: Number(r.baseline_assigned ?? 0),
    baselineVisits: Number(r.baseline_visits ?? 0),
    baselineQuotesValue: Number(r.baseline_quotes_value ?? 0),
    baselineQuotesCount: Number(r.baseline_quotes_count ?? 0),
    baselineOrders: Number(r.baseline_orders ?? 0),
    baselineClosed: Number(r.baseline_closed ?? 0),
  }));

  const institutions: Institution[] = institutionRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    subtitle: r.subtitle ? String(r.subtitle) : undefined,
    locationId: String(r.location_id),
    address: String(r.address),
    contactPerson: String(r.contact_person),
    designation: String(r.designation),
    phone: String(r.phone),
    gstin: r.gstin ? String(r.gstin) : undefined,
    state: r.state ? String(r.state) : undefined,
    status: r.status === 'Closed' ? 'Closed' : 'Open',
    closedByStaffId: r.closed_by_staff_id ? String(r.closed_by_staff_id) : undefined,
    closedAt: r.closed_at ? String(r.closed_at) : undefined,
    principalName: r.principal_name ? String(r.principal_name) : undefined,
    principalMobile: r.principal_mobile ? String(r.principal_mobile) : undefined,
    hods: r.hods ? parseJsonArray<HodEntry>(r.hods, []) : undefined,
    studentCounts: r.student_counts ? parseJsonArray<StudentStreamEntry>(r.student_counts, []) : undefined,
  }));

  const visits: VisitRecord[] = visitRows.map((r) => ({
    id: String(r.id),
    visitCode: String(r.visit_code),
    institutionId: String(r.institution_id),
    staffId: String(r.staff_id),
    locationId: String(r.location_id),
    date: String(r.visit_date),
    timeLabel: String(r.time_label),
    punchLat: Number(r.punch_lat),
    punchLng: Number(r.punch_lng),
    gpsVerified: Boolean(r.gps_verified),
    isOutsideMeeting: Boolean(r.is_outside_meeting),
    meetingPlaceNote: r.meeting_place_note ? String(r.meeting_place_note) : undefined,
    addressOverride: r.address_override ? String(r.address_override) : undefined,
    contactPerson: String(r.contact_person),
    contactMobile: String(r.contact_mobile),
    contactDesignation: String(r.contact_designation),
    discussion: String(r.discussion),
    focusProducts: parseJsonArray<string>(r.focus_products, []),
    finalDiscussion: String(r.final_discussion),
    nextVisitDate: String(r.next_visit_date ?? ''),
    orderStatus: (r.order_status as VisitRecord['orderStatus']) || 'no_order',
    quotationId: r.quotation_id ? String(r.quotation_id) : undefined,
    orderNo: r.order_no ? String(r.order_no) : undefined,
    principalName: r.principal_name ? String(r.principal_name) : undefined,
    principalMobile: r.principal_mobile ? String(r.principal_mobile) : undefined,
    hods: r.hods ? parseJsonArray<HodEntry>(r.hods, []) : undefined,
    studentCounts: r.student_counts ? parseJsonArray<StudentStreamEntry>(r.student_counts, []) : undefined,
  }));

  const defaultBankSnapshot: BankSnapshot = {
    bankName: DEFAULT_COMPANY_SETTINGS.bankName,
    branch: DEFAULT_COMPANY_SETTINGS.bankBranch,
    accountNo: DEFAULT_COMPANY_SETTINGS.bankAccountNo,
    ifsc: DEFAULT_COMPANY_SETTINGS.bankIfsc,
  };

  const quotations: Quotation[] = quotationRows.map((r) => ({
    id: String(r.id),
    quoteNo: String(r.quote_no),
    date: String(r.quote_date),
    validUntil: String(r.valid_until),
    reference: String(r.reference ?? ''),
    preparedBy: String(r.prepared_by ?? ''),
    preparedByStaffId: r.prepared_by_staff_id ? String(r.prepared_by_staff_id) : undefined,
    institutionId: r.institution_id ? String(r.institution_id) : undefined,
    visitId: r.visit_id ? String(r.visit_id) : undefined,
    customerName: String(r.customer_name ?? ''),
    customerGstin: String(r.customer_gstin ?? ''),
    customerAddress: String(r.customer_address ?? ''),
    customerPhone: String(r.customer_phone ?? ''),
    customerState: String(r.customer_state ?? ''),
    items: parseJsonArray<QuotationLineItem>(r.items, []),
    otherCharges: Number(r.other_charges ?? 0),
    dispatchTime: String(r.dispatch_time ?? ''),
    paymentTerms: String(r.payment_terms ?? ''),
    termsConditions: String(r.terms_conditions ?? ''),
    bankSnapshot: parseJsonObject<BankSnapshot>(r.bank_snapshot, defaultBankSnapshot),
    status: (r.status as Quotation['status']) || 'Draft',
    orderNo: r.order_no ? String(r.order_no) : undefined,
    orderConfirmedAt: r.order_confirmed_at ? String(r.order_confirmed_at) : undefined,
    orderStage: r.order_stage
      ? (String(r.order_stage) as Quotation['orderStage'])
      : r.status === 'Order Confirmed' || r.order_no
        ? 'Confirmed'
        : undefined,
    orderStageUpdatedAt: r.order_stage_updated_at ? String(r.order_stage_updated_at) : undefined,
    orderNotes: r.order_notes ? String(r.order_notes) : undefined,
    deletedAt: r.deleted_at ? String(r.deleted_at) : undefined,
  }));

  const sRow = settingsRows[0];
  const companySettings: CompanySettings = sRow
    ? {
        companyName: String(sRow.company_name),
        phone: String(sRow.phone),
        gstin: String(sRow.gstin),
        address: String(sRow.address),
        logoFilename: String(sRow.logo_filename),
        logoDataUrl: sRow.logo_data_url ? String(sRow.logo_data_url) : undefined,
        bankName: String(sRow.bank_name),
        bankBranch: String(sRow.bank_branch),
        bankAccountNo: String(sRow.bank_account_no),
        bankIfsc: String(sRow.bank_ifsc),
        mandatoryPaymentNote: String(sRow.mandatory_payment_note),
        defaultDispatchTime: String(sRow.default_dispatch_time),
        defaultPaymentTerms: String(sRow.default_payment_terms),
        defaultTermsConditions: String(sRow.default_terms_conditions),
        lastUpdated: String(sRow.last_updated),
        lastUpdatedBy: String(sRow.last_updated_by),
        studentStreams: (() => {
          const parsed = parseJsonArray<string>(sRow.student_streams, DEFAULT_COMPANY_SETTINGS.studentStreams);
          return parsed.length > 0 ? parsed : DEFAULT_COMPANY_SETTINGS.studentStreams;
        })(),
        visitFieldRules: {
          ...DEFAULT_COMPANY_SETTINGS.visitFieldRules,
          ...parseJsonObject<Partial<VisitFieldRules>>(
            sRow.visit_field_rules,
            DEFAULT_COMPANY_SETTINGS.visitFieldRules
          ),
        },
      }
    : DEFAULT_COMPANY_SETTINGS;

  const counterMap = new Map<string, number>();
  for (const row of counterRows) {
    counterMap.set(String(row.name), Number(row.value));
  }

  return {
    roles,
    staff,
    locations,
    institutions,
    visits,
    quotations,
    companySettings,
    nextQuoteNum: counterMap.get('nextQuoteNum') ?? 1001,
    nextOrderNum: counterMap.get('nextOrderNum') ?? 1001,
    nextVisitNum: counterMap.get('nextVisitNum') ?? 1001,
  };
}

export async function bumpCounter(name: 'nextQuoteNum' | 'nextOrderNum' | 'nextVisitNum', nextValue: number) {
  const pool = getMysqlPool();
  await pool.execute(
    'INSERT INTO app_counters (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = GREATEST(value, VALUES(value))',
    [name, Math.floor(nextValue)]
  );
}
