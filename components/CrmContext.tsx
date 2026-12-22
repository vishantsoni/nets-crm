'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdminView,
  AppMode,
  CompanySettings,
  Institution,
  LocationZone,
  Quotation,
  StaffMember,
  StaffTab,
  StaffView,
  ToastMessage,
  VisitRecord,
} from '@/lib/types';
import {
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_INSTITUTIONS,
  INITIAL_LOCATIONS,
  INITIAL_QUOTATIONS,
  INITIAL_STAFF,
  INITIAL_VISITS,
} from '@/lib/seed';
import { formatDisplayDate, formatDisplayTimeNow, getInitials, getOffsetDateISO, getTodayISO } from '@/lib/format';
import { AuthUser, useAuth } from './AuthContext';

const STORAGE_KEY = 'nets_field_crm_state_v1';

interface PersistedData {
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

interface CrmContextValue {
  // Hydration flag
  hydrated: boolean;

  // Navigation State
  appMode: AppMode;
  setAppMode: (mode: AppMode) => void;
  adminView: AdminView;
  setAdminView: (view: AdminView) => void;
  staffView: StaffView;
  setStaffView: (view: StaffView) => void;
  staffTab: StaffTab;
  setStaffTab: (tab: StaffTab) => void;
  activeStaffId: string;
  setActiveStaffId: (id: string) => void;
  activeInstitutionForVisit: {
    institutionId: string;
    punchLat: number;
    punchLng: number;
    punchedAtLabel: string;
  } | null;
  activeQuotationId: string | null;
  setActiveQuotationId: (id: string | null) => void;
  previewMode: 'quotation' | 'order';
  setPreviewMode: (mode: 'quotation' | 'order') => void;

  // Data collections
  staff: StaffMember[];
  locations: LocationZone[];
  institutions: Institution[];
  visits: VisitRecord[];
  quotations: Quotation[];
  companySettings: CompanySettings;

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  // Actions
  saveStaff: (member: Omit<StaffMember, 'id' | 'initials'> & { id?: string }) => void;
  toggleStaffActive: (staffId: string) => void;
  addLocation: (name: string, city: string, zoneCode: string) => LocationZone;
  assignStaffToLocation: (locationId: string, staffIds: string[]) => void;
  addInstitution: (
    data: Omit<Institution, 'id' | 'status' | 'closedByStaffId' | 'closedAt'>
  ) => { ok: boolean; reason?: string; institution?: Institution };
  bulkImportInstitutions: (
    locationId: string,
    rows: Array<{
      name: string;
      address: string;
      contactPerson: string;
      phone: string;
      designation?: string;
      subtitle?: string;
    }>
  ) => { imported: number; skippedDuplicates: number };
  toggleInstitutionStatus: (institutionId: string, staffId?: string) => void;
  startPunchInVisit: (institutionId: string, coords?: { lat: number; lng: number }) => void;
  saveVisit: (data: Omit<VisitRecord, 'id' | 'visitCode' | 'date' | 'timeLabel'>) => VisitRecord;
  closeLeadFromVisit: (institutionId: string, staffId: string) => void;
  createQuotationFromContext: (params: {
    institutionId?: string;
    visitId?: string;
    preparedByStaffId?: string;
  }) => Quotation;
  saveQuotation: (quote: Quotation) => void;
  convertQuotationToOrder: (quotationId: string) => string | undefined;
  openQuotationEditor: (quotationId: string, fromStaff?: boolean) => void;
  openQuotationPreview: (quotationId: string, mode?: 'quotation' | 'order') => void;
  updateCompanySettings: (next: Partial<CompanySettings>) => void;
  resetCompanySettings: () => void;
}

const CrmContext = createContext<CrmContextValue | null>(null);

function getDefaultData(): PersistedData {
  return {
    staff: INITIAL_STAFF,
    locations: INITIAL_LOCATIONS,
    institutions: INITIAL_INSTITUTIONS,
    visits: INITIAL_VISITS,
    quotations: INITIAL_QUOTATIONS,
    companySettings: DEFAULT_COMPANY_SETTINGS,
    nextQuoteNum: 1006,
    nextOrderNum: 8843,
    nextVisitNum: 2050,
  };
}

export function CrmProvider({
  children,
  authToken,
  authUser,
}: {
  children: React.ReactNode;
  authToken: string;
  authUser: AuthUser;
}) {
  const { logout } = useAuth();
  const isStaffUser = authUser.role === 'staff';

  const [data, setData] = useState<PersistedData>(getDefaultData);
  const [hydrated, setHydrated] = useState(false);

  const [appMode, setAppModeState] = useState<AppMode>(isStaffUser ? 'staff' : 'admin');
  const [adminView, setAdminView] = useState<AdminView>('dashboard');
  const [staffView, setStaffView] = useState<StaffView>('home');
  const [staffTab, setStaffTab] = useState<StaffTab>('home');
  const [activeStaffId, setActiveStaffIdState] = useState<string>(
    isStaffUser ? authUser.id : 'staff-ananya'
  );
  const [activeInstitutionForVisit, setActiveInstitutionForVisit] = useState<{
    institutionId: string;
    punchLat: number;
    punchLng: number;
    punchedAtLabel: string;
  } | null>(null);
  const [activeQuotationId, setActiveQuotationId] = useState<string | null>('quote-1001');
  const [previewMode, setPreviewMode] = useState<'quotation' | 'order'>('quotation');

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mysqlEnabledRef = useRef(false);

  const setAppMode = useCallback(
    (mode: AppMode) => {
      if (isStaffUser && mode === 'admin') return;
      setAppModeState(mode);
    },
    [isStaffUser]
  );

  const setActiveStaffId = useCallback(
    (id: string) => {
      if (isStaffUser && id !== authUser.id) return;
      setActiveStaffIdState(id);
    },
    [isStaffUser, authUser.id]
  );

  const syncApi = useCallback(
    async (url: string, method: 'POST' | 'PATCH' | 'PUT', payload: unknown) => {
      if (!mysqlEnabledRef.current) return;
      try {
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          logout();
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      } catch {
        setToast({
          id: Date.now(),
          text: 'Saved locally — MySQL sync failed. Check your database connection.',
          tone: 'warning',
        });
      }
    },
    [authToken, logout]
  );

  const syncStaffAuthMemory = useCallback(
    async (payload: Record<string, unknown>) => {
      if (isStaffUser) return;
      try {
        await fetch('/api/auth/staff-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        });
      } catch {
        // non-fatal preview helper sync
      }
    },
    [authToken, isStaffUser]
  );

  // Hydrate from MySQL API when configured; fall back to localStorage otherwise
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const res = await fetch('/api/crm/bootstrap', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          if (!cancelled) logout();
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as {
            configured?: boolean;
            connected?: boolean;
            data?: PersistedData;
          };
          if (!cancelled && json.connected && json.data) {
            mysqlEnabledRef.current = true;
            const incomingSettings = json.data.companySettings;
            setData({
              ...json.data,
              companySettings: {
                ...DEFAULT_COMPANY_SETTINGS,
                ...incomingSettings,
                studentStreams:
                  incomingSettings?.studentStreams?.length
                    ? incomingSettings.studentStreams
                    : DEFAULT_COMPANY_SETTINGS.studentStreams,
                visitFieldRules: {
                  ...DEFAULT_COMPANY_SETTINGS.visitFieldRules,
                  ...(incomingSettings?.visitFieldRules ?? {}),
                },
              },
            });
            setHydrated(true);
            return;
          }
        }
      } catch {
        // Fallback to localStorage below
      }

      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedData>;
          if (parsed.staff && parsed.locations && parsed.institutions) {
            setData({
              staff: parsed.staff,
              locations: parsed.locations,
              institutions: parsed.institutions,
              visits: parsed.visits ?? INITIAL_VISITS,
              quotations: parsed.quotations ?? INITIAL_QUOTATIONS,
              companySettings: {
                ...DEFAULT_COMPANY_SETTINGS,
                ...(parsed.companySettings ?? {}),
                studentStreams:
                  parsed.companySettings?.studentStreams?.length
                    ? parsed.companySettings.studentStreams
                    : DEFAULT_COMPANY_SETTINGS.studentStreams,
                visitFieldRules: {
                  ...DEFAULT_COMPANY_SETTINGS.visitFieldRules,
                  ...(parsed.companySettings?.visitFieldRules ?? {}),
                },
              },
              nextQuoteNum: parsed.nextQuoteNum ?? 1006,
              nextOrderNum: parsed.nextOrderNum ?? 8843,
              nextVisitNum: parsed.nextVisitNum ?? 2050,
            });
          }
        }
      } catch {
        // ignore corrupted storage
      } finally {
        if (!cancelled) setHydrated(true);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [authToken, logout]);

  // Persist to localStorage after hydration (offline cache & unconfigured fallback)
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // storage quota exceeded or blocked
    }
  }, [data, hydrated]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const saveStaff = useCallback(
    (member: Omit<StaffMember, 'id' | 'initials'> & { id?: string }) => {
      const initials = getInitials(member.name);
      const id = member.id || `staff-${Date.now()}`;
      setData((prev) => {
        if (member.id) {
          return {
            ...prev,
            staff: prev.staff.map((s) =>
              s.id === member.id ? { ...s, ...member, initials } : s
            ),
          };
        }
        const newStaff: StaffMember = {
          ...member,
          id,
          initials,
          baselineAssigned: 0,
          baselineVisits: 0,
          baselineQuotesValue: 0,
          baselineQuotesCount: 0,
          baselineOrders: 0,
          baselineClosed: 0,
        };
        return { ...prev, staff: [newStaff, ...prev.staff] };
      });
      void syncApi('/api/crm/staff', 'POST', {
        id,
        name: member.name,
        initials,
        phone: member.phone,
        email: member.email,
        password: member.password,
        role: member.role,
        locationIds: member.locationIds,
        active: member.active,
      });
      void syncStaffAuthMemory({
        action: 'upsert',
        id,
        email: member.email,
        name: member.name,
        password: member.password,
        active: member.active,
      });
      showToast(member.id ? `Updated staff profile for ${member.name}` : `Added ${member.name} to Staff List`);
    },
    [showToast, syncApi, syncStaffAuthMemory]
  );

  const toggleStaffActive = useCallback(
    (staffId: string) => {
      let targetName = '';
      let nextState = false;
      setData((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => {
          if (s.id === staffId) {
            targetName = s.name;
            nextState = !s.active;
            return { ...s, active: nextState };
          }
          return s;
        }),
      }));
      void syncApi('/api/crm/staff', 'PATCH', { id: staffId, active: nextState });
      void syncStaffAuthMemory({ action: 'toggle', id: staffId, active: nextState });
      if (targetName) {
        showToast(`${targetName} marked ${nextState ? 'Active' : 'Inactive'}`, 'info');
      }
    },
    [showToast, syncApi, syncStaffAuthMemory]
  );

  const addLocation = useCallback(
    (name: string, city: string, zoneCode: string): LocationZone => {
      const loc: LocationZone = {
        id: `loc-${Date.now()}`,
        name: name.trim(),
        city: city.trim() || name.trim(),
        zoneCode: zoneCode.trim().toUpperCase() || 'ZONE',
      };
      setData((prev) => ({
        ...prev,
        locations: [...prev.locations, loc],
      }));
      void syncApi('/api/crm/locations', 'POST', loc);
      showToast(`Added location zone: ${loc.name}`);
      return loc;
    },
    [showToast, syncApi]
  );

  const assignStaffToLocation = useCallback(
    (locationId: string, staffIds: string[]) => {
      setData((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => {
          const shouldHave = staffIds.includes(s.id);
          const hasIt = s.locationIds.includes(locationId);
          if (shouldHave && !hasIt) {
            return { ...s, locationIds: [...s.locationIds, locationId] };
          }
          if (!shouldHave && hasIt) {
            return { ...s, locationIds: s.locationIds.filter((id) => id !== locationId) };
          }
          return s;
        }),
      }));
      void syncApi('/api/crm/locations', 'PATCH', { locationId, staffIds });
      const locName = data.locations.find((l) => l.id === locationId)?.name ?? 'zone';
      showToast(`Updated multi-staff assignment for ${locName} (${staffIds.length} assigned)`);
    },
    [data.locations, showToast, syncApi]
  );

  const addInstitution = useCallback(
    (input: Omit<Institution, 'id' | 'status' | 'closedByStaffId' | 'closedAt'>) => {
      const duplicate = data.institutions.find(
        (inst) =>
          inst.locationId === input.locationId &&
          inst.name.trim().toLowerCase() === input.name.trim().toLowerCase()
      );
      if (duplicate) {
        showToast(`Duplicate skipped: ${input.name} already exists in this location`, 'warning');
        return { ok: false, reason: 'duplicate' };
      }
      const newInst: Institution = {
        ...input,
        id: `inst-${Date.now()}`,
        status: 'Open',
      };
      setData((prev) => ({
        ...prev,
        institutions: [newInst, ...prev.institutions],
      }));
      void syncApi('/api/crm/institutions', 'POST', { institutions: [newInst] });
      showToast(`Added ${newInst.name}`);
      return { ok: true, institution: newInst };
    },
    [data.institutions, showToast, syncApi]
  );

  const bulkImportInstitutions = useCallback(
    (
      locationId: string,
      rows: Array<{
        name: string;
        address: string;
        contactPerson: string;
        phone: string;
        designation?: string;
        subtitle?: string;
      }>
    ) => {
      const existingNames = new Set(
        data.institutions
          .filter((i) => i.locationId === locationId)
          .map((i) => i.name.trim().toLowerCase())
      );
      const added: Institution[] = [];
      let skippedDuplicates = 0;
      rows.forEach((row, idx) => {
        const cleanName = (row.name || '').trim();
        if (!cleanName) return;
        const key = cleanName.toLowerCase();
        if (existingNames.has(key)) {
          skippedDuplicates += 1;
          return;
        }
        existingNames.add(key);
        added.push({
          id: `inst-imp-${Date.now()}-${idx}`,
          name: cleanName,
          subtitle: row.subtitle?.trim() || 'Imported Institution',
          locationId,
          address: row.address?.trim() || 'Address Pending',
          contactPerson: row.contactPerson?.trim() || 'Principal',
          designation: row.designation?.trim() || 'Principal',
          phone: row.phone?.trim() || '—',
          status: 'Open',
        });
      });
      if (added.length > 0) {
        setData((prev) => ({ ...prev, institutions: [...added, ...prev.institutions] }));
        void syncApi('/api/crm/institutions', 'POST', { institutions: added });
      }
      const imported = added.length;
      const locName = data.locations.find((l) => l.id === locationId)?.name ?? 'selected zone';
      showToast(
        `Imported ${imported} institution${imported === 1 ? '' : 's'} into ${locName}` +
          (skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate${skippedDuplicates === 1 ? '' : 's'} skipped)` : '')
      );
      return { imported, skippedDuplicates };
    },
    [data.institutions, data.locations, showToast, syncApi]
  );

  const toggleInstitutionStatus = useCallback(
    (institutionId: string, staffId?: string) => {
      const target = data.institutions.find((i) => i.id === institutionId);
      if (!target) return;
      const closing = target.status === 'Open';
      const closedByStaffId = closing ? (staffId || 'staff-ananya') : null;
      const closedAt = closing ? getTodayISO() : null;

      setData((prev) => ({
        ...prev,
        institutions: prev.institutions.map((inst) => {
          if (inst.id !== institutionId) return inst;
          if (closing) {
            return {
              ...inst,
              status: 'Closed',
              closedByStaffId: closedByStaffId ?? undefined,
              closedAt: closedAt ?? undefined,
            };
          }
          return {
            ...inst,
            status: 'Open',
            closedByStaffId: undefined,
            closedAt: undefined,
          };
        }),
      }));
      void syncApi('/api/crm/institutions', 'PATCH', {
        id: institutionId,
        status: closing ? 'Closed' : 'Open',
        closedByStaffId,
        closedAt,
      });
      showToast(
        closing
          ? `Lead closed: ${target.name} (hidden from all assigned staff)`
          : `Lead reopened: ${target.name}`,
        'info'
      );
    },
    [data.institutions, showToast, syncApi]
  );

  const startPunchInVisit = useCallback(
    (institutionId: string, coords?: { lat: number; lng: number }) => {
      const lat = coords ? Number(coords.lat.toFixed(4)) : 13.2602;
      const lng = coords ? Number(coords.lng.toFixed(4)) : 76.4705;
      const punchedAtLabel = formatDisplayTimeNow();
      setActiveInstitutionForVisit({
        institutionId,
        punchLat: lat,
        punchLng: lng,
        punchedAtLabel,
      });
      setAppMode('staff');
      setStaffView('daily-visit');
      const inst = data.institutions.find((i) => i.id === institutionId);
      showToast(`GPS Punched In at ${inst?.name ?? 'Institution'} (${lat}° N, ${lng}° E)`);
    },
    [data.institutions, setAppMode, showToast]
  );

  const saveVisit = useCallback(
    (input: Omit<VisitRecord, 'id' | 'visitCode' | 'date' | 'timeLabel'>): VisitRecord => {
      const visitCode = `V-${data.nextVisitNum}`;
      const nextVisitNum = data.nextVisitNum + 1;
      const newVisit: VisitRecord = {
        ...input,
        id: `visit-${Date.now()}`,
        visitCode,
        date: getTodayISO(),
        timeLabel: formatDisplayTimeNow(),
      };
      setData((prev) => ({
        ...prev,
        nextVisitNum,
        visits: [newVisit, ...prev.visits],
        institutions: prev.institutions.map((inst) =>
          inst.id === input.institutionId
            ? {
                ...inst,
                principalName: input.principalName ?? inst.principalName,
                principalMobile: input.principalMobile ?? inst.principalMobile,
                hods: input.hods ?? inst.hods,
                studentCounts: input.studentCounts ?? inst.studentCounts,
              }
            : inst
        ),
      }));
      void syncApi('/api/crm/visits', 'POST', { ...newVisit, nextVisitNum });
      showToast(`Visit #${visitCode} saved with GPS coordinates`);
      return newVisit;
    },
    [data.nextVisitNum, showToast, syncApi]
  );

  const closeLeadFromVisit = useCallback(
    (institutionId: string, staffId: string) => {
      const inst = data.institutions.find((i) => i.id === institutionId);
      const closedAt = getTodayISO();
      setData((prev) => ({
        ...prev,
        institutions: prev.institutions.map((i) =>
          i.id === institutionId
            ? {
                ...i,
                status: 'Closed',
                closedByStaffId: staffId,
                closedAt,
              }
            : i
        ),
      }));
      void syncApi('/api/crm/institutions', 'PATCH', {
        id: institutionId,
        status: 'Closed',
        closedByStaffId: staffId,
        closedAt,
      });
      showToast(
        `${inst?.name ?? 'Lead'} marked Closed — now hidden from ALL staff in that zone`
      );
      setStaffView('home');
      setStaffTab('home');
    },
    [data.institutions, showToast, syncApi]
  );

  const createQuotationFromContext = useCallback(
    (params: { institutionId?: string; visitId?: string; preparedByStaffId?: string }): Quotation => {
      const inst = params.institutionId
        ? data.institutions.find((i) => i.id === params.institutionId)
        : undefined;
      const staffMember = params.preparedByStaffId
        ? data.staff.find((s) => s.id === params.preparedByStaffId)
        : data.staff.find((s) => s.id === activeStaffId);
      const quoteNo = `NETS/Q/${data.nextQuoteNum}`;
      const newQuote: Quotation = {
        id: `quote-${Date.now()}`,
        quoteNo,
        date: getTodayISO(),
        validUntil: getOffsetDateISO(30),
        reference: params.visitId ? `Visit #${params.visitId.replace('visit-', 'V-')}` : 'Direct Inquiry',
        preparedBy: staffMember
          ? `${staffMember.name} (${staffMember.role})`
          : 'Arvind Kumar (National Sales Admin)',
        preparedByStaffId: staffMember?.id,
        institutionId: inst?.id,
        visitId: params.visitId,
        customerName: inst ? `The Principal, ${inst.name}` : '',
        customerGstin: inst?.gstin || '',
        customerAddress: inst?.address || '',
        customerPhone: inst?.phone || '',
        customerState: inst?.state || 'Uttar Pradesh (Code: 09)',
        items: [
          {
            id: `li-${Date.now()}-1`,
            description: 'NETS Formula Book - Class 10th (2027 Ed.)',
            hsn: '49011010',
            qty: 200,
            unit: 'Pcs',
            rate: 150,
            gstPercent: 0,
          },
          {
            id: `li-${Date.now()}-2`,
            description: 'Ruled Examination Answer Sheet (16 Pages, Pack of 100)',
            hsn: '48202000',
            qty: 100,
            unit: 'Packs',
            rate: 400,
            gstPercent: 12,
          },
        ],
        otherCharges: 1000,
        dispatchTime: data.companySettings.defaultDispatchTime,
        paymentTerms: data.companySettings.defaultPaymentTerms,
        termsConditions: data.companySettings.defaultTermsConditions,
        bankSnapshot: {
          bankName: data.companySettings.bankName,
          branch: data.companySettings.bankBranch,
          accountNo: data.companySettings.bankAccountNo,
          ifsc: data.companySettings.bankIfsc,
        },
        status: 'Draft',
      };

      const nextQuoteNum = data.nextQuoteNum + 1;
      setData((prev) => ({
        ...prev,
        nextQuoteNum,
        quotations: [newQuote, ...prev.quotations],
      }));
      void syncApi('/api/crm/quotations', 'POST', { ...newQuote, nextQuoteNum });
      setActiveQuotationId(newQuote.id);
      if (isStaffUser || appMode === 'staff') {
        setAppModeState('staff');
        setStaffView('quotation-editor');
      } else {
        setAppModeState('admin');
        setAdminView('quotation-editor');
      }
      showToast(`Created quotation ${quoteNo}`);
      return newQuote;
    },
    [activeStaffId, appMode, data.companySettings, data.institutions, data.nextQuoteNum, data.staff, isStaffUser, showToast, syncApi]
  );

  const saveQuotation = useCallback(
    (quote: Quotation) => {
      setData((prev) => ({
        ...prev,
        quotations: prev.quotations.some((q) => q.id === quote.id)
          ? prev.quotations.map((q) => (q.id === quote.id ? quote : q))
          : [quote, ...prev.quotations],
      }));
      void syncApi('/api/crm/quotations', 'POST', quote);
      showToast(`Quotation ${quote.quoteNo} saved`);
    },
    [showToast, syncApi]
  );

  const convertQuotationToOrder = useCallback(
    (quotationId: string): string | undefined => {
      const existing = data.quotations.find((q) => q.id === quotationId);
      if (!existing) return undefined;
      if (existing.orderNo) {
        showToast(`Already converted to Order #${existing.orderNo}`, 'info');
        return existing.orderNo;
      }
      const orderNo = `PO-${data.nextOrderNum}`;
      const orderConfirmedAt = getTodayISO();
      const nextOrderNum = data.nextOrderNum + 1;
      setData((prev) => ({
        ...prev,
        nextOrderNum,
        quotations: prev.quotations.map((q) =>
          q.id === quotationId
            ? {
                ...q,
                status: 'Order Confirmed',
                orderNo,
                orderConfirmedAt,
              }
            : q
        ),
        visits: prev.visits.map((v) =>
          v.quotationId === quotationId ? { ...v, orderStatus: 'order_confirmed', orderNo } : v
        ),
      }));
      void syncApi('/api/crm/quotations', 'PATCH', {
        quotationId,
        orderNo,
        orderConfirmedAt,
        nextOrderNum,
      });
      showToast(`Quotation ${existing.quoteNo} converted to Order #${orderNo}`);
      return orderNo;
    },
    [data.nextOrderNum, data.quotations, showToast, syncApi]
  );

  const openQuotationEditor = useCallback(
    (quotationId: string, fromStaff?: boolean) => {
      setActiveQuotationId(quotationId);
      if (isStaffUser || fromStaff || appMode === 'staff') {
        setAppModeState('staff');
        setStaffView('quotation-editor');
      } else {
        setAppModeState('admin');
        setAdminView('quotation-editor');
      }
    },
    [appMode, isStaffUser]
  );

  const openQuotationPreview = useCallback(
    (quotationId: string, mode: 'quotation' | 'order' = 'quotation') => {
      setActiveQuotationId(quotationId);
      setPreviewMode(mode);
      if (isStaffUser || appMode === 'staff') {
        setAppModeState('staff');
        setStaffView('quotation-preview');
      } else {
        setAppModeState('admin');
        setAdminView('quotation-preview');
      }
    },
    [appMode, isStaffUser]
  );

  const updateCompanySettings = useCallback(
    (next: Partial<CompanySettings>) => {
      const merged: CompanySettings = {
        ...data.companySettings,
        ...next,
        mandatoryPaymentNote: DEFAULT_COMPANY_SETTINGS.mandatoryPaymentNote,
        lastUpdated: formatDisplayDate(getTodayISO()),
        lastUpdatedBy: 'Arvind Kumar',
      };
      setData((prev) => ({
        ...prev,
        companySettings: merged,
      }));
      void syncApi('/api/crm/settings', 'PUT', merged);
      showToast('Company & Quotation Settings saved');
    },
    [data.companySettings, showToast, syncApi]
  );

  const resetCompanySettings = useCallback(() => {
    const restored: CompanySettings = {
      ...DEFAULT_COMPANY_SETTINGS,
      lastUpdated: formatDisplayDate(getTodayISO()),
    };
    setData((prev) => ({
      ...prev,
      companySettings: restored,
    }));
    void syncApi('/api/crm/settings', 'PUT', restored);
    showToast('Restored default company & quotation settings', 'info');
  }, [showToast, syncApi]);

  const value = useMemo<CrmContextValue>(
    () => ({
      hydrated,
      appMode,
      setAppMode,
      adminView,
      setAdminView,
      staffView,
      setStaffView,
      staffTab,
      setStaffTab,
      activeStaffId,
      setActiveStaffId,
      activeInstitutionForVisit,
      activeQuotationId,
      setActiveQuotationId,
      previewMode,
      setPreviewMode,
      staff: data.staff,
      locations: data.locations,
      institutions: data.institutions,
      visits: data.visits,
      quotations: data.quotations,
      companySettings: data.companySettings,
      toast,
      showToast,
      dismissToast,
      saveStaff,
      toggleStaffActive,
      addLocation,
      assignStaffToLocation,
      addInstitution,
      bulkImportInstitutions,
      toggleInstitutionStatus,
      startPunchInVisit,
      saveVisit,
      closeLeadFromVisit,
      createQuotationFromContext,
      saveQuotation,
      convertQuotationToOrder,
      openQuotationEditor,
      openQuotationPreview,
      updateCompanySettings,
      resetCompanySettings,
    }),
    [
      hydrated,
      appMode,
      setAppMode,
      adminView,
      staffView,
      staffTab,
      activeStaffId,
      setActiveStaffId,
      activeInstitutionForVisit,
      activeQuotationId,
      previewMode,
      data,
      toast,
      showToast,
      dismissToast,
      saveStaff,
      toggleStaffActive,
      addLocation,
      assignStaffToLocation,
      addInstitution,
      bulkImportInstitutions,
      toggleInstitutionStatus,
      startPunchInVisit,
      saveVisit,
      closeLeadFromVisit,
      createQuotationFromContext,
      saveQuotation,
      convertQuotationToOrder,
      openQuotationEditor,
      openQuotationPreview,
      updateCompanySettings,
      resetCompanySettings,
    ]
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) {
    throw new Error('useCrm must be used inside CrmProvider');
  }
  return ctx;
}
