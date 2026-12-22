export type RoleTitle = 'Field Sales Executive';

export type OrderStatus = 'no_order' | 'quotation_needed' | 'order_confirmed';

export type LeadStatus = 'Open' | 'Closed';

export type QuotationStatus = 'Draft' | 'Sent' | 'Order Confirmed';

export interface StaffMember {
  id: string;
  name: string;
  initials: string;
  phone: string;
  email: string;
  password: string;
  role: RoleTitle;
  locationIds: string[];
  active: boolean;
  baselineAssigned?: number;
  baselineVisits?: number;
  baselineQuotesValue?: number;
  baselineQuotesCount?: number;
  baselineOrders?: number;
  baselineClosed?: number;
}

export interface LocationZone {
  id: string;
  name: string;
  city: string;
  zoneCode: string;
}

export interface HodEntry {
  id: string;
  subject: string;
  name: string;
  mobile: string;
  isCore?: boolean;
}

export interface StudentStreamEntry {
  stream: string;
  count: number;
  isCustom?: boolean;
}

export interface VisitFieldRules {
  requirePrincipal: boolean;
  requireCoreHods: boolean;
  requireOtherHod: boolean;
  requireStreams: boolean;
}

export const CORE_HOD_SUBJECTS = ['Physics', 'Chemistry', 'Math', 'Biology'] as const;

export interface Institution {
  id: string;
  name: string;
  subtitle?: string;
  locationId: string;
  address: string;
  contactPerson: string;
  designation: string;
  phone: string;
  gstin?: string;
  state?: string;
  status: LeadStatus;
  closedByStaffId?: string;
  closedAt?: string;
  principalName?: string;
  principalMobile?: string;
  hods?: HodEntry[];
  studentCounts?: StudentStreamEntry[];
}

export interface VisitRecord {
  id: string;
  visitCode: string;
  institutionId: string;
  staffId: string;
  locationId: string;
  date: string; // YYYY-MM-DD
  timeLabel: string; // e.g., "09:42 AM"
  punchLat: number;
  punchLng: number;
  gpsVerified: boolean;
  isOutsideMeeting: boolean;
  meetingPlaceNote?: string;
  addressOverride?: string;
  contactPerson: string;
  contactMobile: string;
  contactDesignation: string;
  discussion: string;
  focusProducts: string[];
  finalDiscussion: string;
  nextVisitDate: string; // YYYY-MM-DD or ''
  orderStatus: OrderStatus;
  quotationId?: string;
  orderNo?: string;
  principalName?: string;
  principalMobile?: string;
  hods?: HodEntry[];
  studentCounts?: StudentStreamEntry[];
}

export interface QuotationLineItem {
  id: string;
  description: string;
  hsn: string;
  qty: number;
  unit: 'Nos' | 'Pcs' | 'Sets' | 'Packs';
  rate: number;
  gstPercent: 0 | 5 | 12 | 18;
}

export interface BankSnapshot {
  bankName: string;
  branch: string;
  accountNo: string;
  ifsc: string;
}

export interface Quotation {
  id: string;
  quoteNo: string;
  date: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  reference: string;
  preparedBy: string;
  preparedByStaffId?: string;
  institutionId?: string;
  visitId?: string;
  customerName: string;
  customerGstin: string;
  customerAddress: string;
  customerPhone: string;
  customerState: string;
  items: QuotationLineItem[];
  otherCharges: number;
  dispatchTime: string;
  paymentTerms: string;
  termsConditions: string;
  bankSnapshot: BankSnapshot;
  status: QuotationStatus;
  orderNo?: string;
  orderConfirmedAt?: string;
}

export interface CompanySettings {
  companyName: string;
  phone: string;
  gstin: string;
  address: string;
  logoFilename: string;
  logoDataUrl?: string;
  bankName: string;
  bankBranch: string;
  bankAccountNo: string;
  bankIfsc: string;
  mandatoryPaymentNote: string;
  defaultDispatchTime: string;
  defaultPaymentTerms: string;
  defaultTermsConditions: string;
  lastUpdated: string;
  lastUpdatedBy: string;
  studentStreams: string[];
  visitFieldRules: VisitFieldRules;
}

export type AdminView =
  | 'dashboard'
  | 'staff-list'
  | 'staff-report'
  | 'locations'
  | 'quotations'
  | 'quotation-editor'
  | 'quotation-preview'
  | 'settings';

export type AppMode = 'admin' | 'staff';

export type StaffView = 'home' | 'daily-visit' | 'quotation-editor' | 'quotation-preview';

export type StaffTab = 'home' | 'followups' | 'quotes' | 'profile';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info' | 'warning' | 'error';
}
