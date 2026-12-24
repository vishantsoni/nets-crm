import {
  CompanySettings,
  CustomRole,
  Institution,
  LocationZone,
  Quotation,
  StaffMember,
  VisitRecord,
} from './types';

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'NETS',
  phone: '9456030177',
  gstin: '09AUFPS8815E1ZA',
  address: 'B-575, Ganga Nagar, Mawana Road, Meerut - 250001, Uttar Pradesh',
  logoFilename: 'nets_official_mark.svg',
  bankName: 'HDFC Bank',
  bankBranch: 'Ganga Nagar, Meerut',
  bankAccountNo: '50200048291045',
  bankIfsc: 'HDFC0001428',
  mandatoryPaymentNote: 'All payments will be made in Bank accounts Only.',
  defaultDispatchTime: '7–10 Working Days from PO & Advance',
  defaultPaymentTerms: '50% Advance with PO, 50% Against Delivery',
  defaultTermsConditions:
    'Quotation is valid until the date mentioned above. Prices are subject to the stated GST and specifications.',
  lastUpdated: '20 Dec 2026',
  lastUpdatedBy: 'Arvind Kumar',
  studentStreams: ['Science', 'Commerce'],
  visitFieldRules: {
    requirePrincipal: true,
    requireCoreHods: true,
    requireOtherHod: false,
    requireStreams: false,
  },
};

export const INITIAL_ROLES: CustomRole[] = [
  {
    id: 'role-sales-manager',
    name: 'Sales Manager',
    description: 'Oversees regional teams, reports, institutions, visits, and quotations.',
    defaultDesignation: 'Sales Manager',
    isSystem: false,
    permissions: {
      dashboard: { read: true, add: false, edit: false, delete: false },
      staff: { read: true, add: true, edit: true, delete: false },
      locations: { read: true, add: true, edit: true, delete: false },
      visits: { read: true, add: true, edit: true, delete: false },
      quotations: { read: true, add: true, edit: true, delete: false },
      settings: { read: true, add: false, edit: false, delete: false },
      roles: { read: false, add: false, edit: false, delete: false },
    },
  },
  {
    id: 'role-area-sales-manager',
    name: 'Area Sales Manager',
    description: 'Manages assigned territories, area executives, visits, and order pipeline.',
    defaultDesignation: 'Area Sales Manager',
    isSystem: false,
    permissions: {
      dashboard: { read: true, add: false, edit: false, delete: false },
      staff: { read: true, add: false, edit: false, delete: false },
      locations: { read: true, add: true, edit: true, delete: false },
      visits: { read: true, add: true, edit: true, delete: false },
      quotations: { read: true, add: true, edit: true, delete: false },
      settings: { read: false, add: false, edit: false, delete: false },
      roles: { read: false, add: false, edit: false, delete: false },
    },
  },
  {
    id: 'role-field-executive',
    name: 'Field Sales Executive',
    description: 'Conducts daily school visits, captures HOD/student details, and raises quotations.',
    defaultDesignation: 'Executive',
    isSystem: false,
    permissions: {
      dashboard: { read: false, add: false, edit: false, delete: false },
      staff: { read: false, add: false, edit: false, delete: false },
      locations: { read: true, add: false, edit: false, delete: false },
      visits: { read: true, add: true, edit: true, delete: false },
      quotations: { read: true, add: true, edit: true, delete: false },
      settings: { read: false, add: false, edit: false, delete: false },
      roles: { read: false, add: false, edit: false, delete: false },
    },
  },
];

export const INITIAL_LOCATIONS: LocationZone[] = [
  { id: 'loc-bengaluru-east', name: 'Bengaluru East', city: 'Bengaluru', zoneCode: 'KA-BLR-E' },
];

export const INITIAL_STAFF: StaffMember[] = [];

export const INITIAL_INSTITUTIONS: Institution[] = [];

export const INITIAL_VISITS: VisitRecord[] = [];

export const INITIAL_QUOTATIONS: Quotation[] = [];
