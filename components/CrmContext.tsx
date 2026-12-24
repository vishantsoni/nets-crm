'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdminView,
  AppMode,
  CompanySettings,
  CustomRole,
  Institution,
  LocationZone,
  OrderFulfillmentStage,
  PermissionAction,
  PermissionModuleId,
  Quotation,
  RolePermissions,
  StaffMember,
  StaffTab,
  StaffView,
  ToastMessage,
  VisitRecord,
} from '@/lib/types';
import {
  createEmptyPermissions,
  createFullPermissions,
  hasAnyManagementAccess,
  resolveStaffRole,
} from '@/lib/permissions';
import {
  DEFAULT_COMPANY_SETTINGS,
  INITIAL_INSTITUTIONS,
  INITIAL_LOCATIONS,
  INITIAL_QUOTATIONS,
  INITIAL_ROLES,
  INITIAL_STAFF,
  INITIAL_VISITS,
} from '@/lib/seed';
import { formatDisplayDate, formatDisplayTimeNow, getInitials, getOffsetDateISO, getTodayISO } from '@/lib/format';
import { AuthUser, useAuth } from './AuthContext';

const STORAGE_KEY = 'nets_field_crm_state_v3';
const LEGACY_STORAGE_KEYS = ['nets_field_crm_state_v1', 'nets_field_crm_state_v2'];

function clearAllCrmLocalStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function clearLegacyCrmLocalStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

interface PersistedData {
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

interface CrmContextValue {
  // Hydration & database error state
  hydrated: boolean;
  dbError: string | null;
  retryDbConnect: () => void;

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
  roles: CustomRole[];
  staff: StaffMember[];
  locations: LocationZone[];
  institutions: Institution[];
  visits: VisitRecord[];
  quotations: Quotation[];
  companySettings: CompanySettings;

  // Role-based access control
  isAdminAuth: boolean;
  currentRole: CustomRole | undefined;
  effectivePermissions: RolePermissions;
  hasManagementAccess: boolean;
  can: (moduleId: PermissionModuleId, action?: PermissionAction) => boolean;

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  // Actions
  saveRole: (role: Omit<CustomRole, 'id'> & { id?: string }) => CustomRole;
  deleteRole: (roleId: string) => { ok: boolean; error?: string };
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
  pendingPostOrder: PendingPostOrder | null;
  openPostOrderModal: (info: PendingPostOrder) => void;
  dismissPostOrderModal: () => void;
  applyPostOrderAction: (params: {
    institutionId: string;
    action: 'close' | 'schedule' | 'keep_open';
    nextVisitDate?: string;
    staffId?: string;
    visitId?: string;
  }) => void;
  createQuotationFromContext: (params: {
    institutionId?: string;
    visitId?: string;
    preparedByStaffId?: string;
  }) => Quotation;
  saveQuotation: (quote: Quotation) => void;
  convertQuotationToOrder: (quotationId: string) => string | undefined;
  updateOrderStage: (quotationId: string, stage: OrderFulfillmentStage, notes?: string) => void;
  moveQuotationToBin: (quotationId: string) => void;
  restoreQuotationFromBin: (quotationId: string) => void;
  permanentlyDeleteQuotation: (quotationId: string) => void;
  openQuotationEditor: (quotationId: string, fromStaff?: boolean) => void;
  openQuotationPreview: (quotationId: string, mode?: 'quotation' | 'order') => void;
  updateCompanySettings: (next: Partial<CompanySettings>) => void;
  resetCompanySettings: () => void;
  flushAllData: () => Promise<boolean>;
}

export interface PendingPostOrder {
  institutionId: string;
  schoolName: string;
  orderNo?: string;
  staffId?: string;
  visitId?: string;
  onDone?: () => void;
}

const CrmContext = createContext<CrmContextValue | null>(null);

function getDefaultData(): PersistedData {
  return {
    roles: INITIAL_ROLES,
    staff: INITIAL_STAFF,
    locations: INITIAL_LOCATIONS,
    institutions: INITIAL_INSTITUTIONS,
    visits: INITIAL_VISITS,
    quotations: INITIAL_QUOTATIONS,
    companySettings: DEFAULT_COMPANY_SETTINGS,
    nextQuoteNum: 1001,
    nextOrderNum: 1001,
    nextVisitNum: 1001,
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
  const [dbError, setDbError] = useState<string | null>(null);
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);
  const [pendingPostOrder, setPendingPostOrder] = useState<PendingPostOrder | null>(null);

  const openPostOrderModal = useCallback((info: PendingPostOrder) => {
    setPendingPostOrder(info);
  }, []);

  const dismissPostOrderModal = useCallback(() => {
    setPendingPostOrder(null);
  }, []);

  const retryDbConnect = useCallback(() => {
    setDbError(null);
    setBootstrapAttempt((n) => n + 1);
  }, []);

  const [appMode, setAppModeState] = useState<AppMode>(isStaffUser ? 'staff' : 'admin');
  const [adminView, setAdminView] = useState<AdminView>('dashboard');
  const [staffView, setStaffView] = useState<StaffView>('home');
  const [staffTab, setStaffTab] = useState<StaffTab>('home');
  const [activeStaffId, setActiveStaffIdState] = useState<string>(
    isStaffUser ? authUser.id : ''
  );
  const [activeInstitutionForVisit, setActiveInstitutionForVisit] = useState<{
    institutionId: string;
    punchLat: number;
    punchLng: number;
    punchedAtLabel: string;
  } | null>(null);
  const [activeQuotationId, setActiveQuotationId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'quotation' | 'order'>('quotation');

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mysqlEnabledRef = useRef(false);
  const storageModeRef = useRef<'loading' | 'mysql' | 'mysql-error' | 'local'>('loading');

  const currentStaffMember = useMemo(() => {
    if (isStaffUser) {
      return data.staff.find((s) => s.id === authUser.id);
    }
    return data.staff.find((s) => s.id === activeStaffId) ?? data.staff[0];
  }, [isStaffUser, data.staff, authUser.id, activeStaffId]);

  const currentRole = useMemo(
    () => resolveStaffRole(data.roles, currentStaffMember),
    [data.roles, currentStaffMember]
  );

  const effectivePermissions = useMemo<RolePermissions>(() => {
    if (!isStaffUser && appMode === 'admin') {
      return createFullPermissions();
    }
    if (!isStaffUser && appMode === 'staff') {
      // Let Super Admin preview exactly what the selected staff member's role sees
      return currentRole ? currentRole.permissions : createFullPermissions();
    }
    // Fail-closed for logged-in staff without a matching role
    return currentRole ? currentRole.permissions : createEmptyPermissions();
  }, [isStaffUser, appMode, currentRole]);

  const can = useCallback(
    (moduleId: PermissionModuleId, action: PermissionAction = 'read') => {
      if (!isStaffUser && appMode === 'admin') return true;
      return Boolean(effectivePermissions[moduleId]?.[action]);
    },
    [isStaffUser, appMode, effectivePermissions]
  );

  const hasManagementAccess = useMemo(() => {
    if (!isStaffUser) return true;
    return currentRole ? hasAnyManagementAccess(currentRole.permissions) : false;
  }, [isStaffUser, currentRole]);

  const setAppMode = useCallback(
    (mode: AppMode) => {
      if (isStaffUser && mode === 'admin' && !hasManagementAccess) return;
      setAppModeState(mode);
    },
    [isStaffUser, hasManagementAccess]
  );

  const setActiveStaffId = useCallback(
    (id: string) => {
      if (isStaffUser && id !== authUser.id) return;
      setActiveStaffIdState(id);
    },
    [isStaffUser, authUser.id]
  );

  const buildAuthHeaders = useCallback(
    (includeJson = false): HeadersInit => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (includeJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      return headers;
    },
    [authToken]
  );

  const syncApi = useCallback(
    async (url: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', payload: unknown) => {
      if (!mysqlEnabledRef.current) return;
      try {
        const res = await fetch(url, {
          method,
          credentials: 'include',
          headers: buildAuthHeaders(true),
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
    [buildAuthHeaders, logout]
  );

  const syncStaffAuthMemory = useCallback(
    async (payload: Record<string, unknown>) => {
      if (isStaffUser) return;
      try {
        const res = await fetch('/api/auth/staff-sync', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(true),
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          setToast({
            id: Date.now(),
            text: errJson.error || 'Staff saved, but login credentials could not be synced.',
            tone: 'warning',
          });
        }
      } catch {
        setToast({
          id: Date.now(),
          text: 'Staff saved locally — login sync server unreachable.',
          tone: 'warning',
        });
      }
    },
    [buildAuthHeaders, isStaffUser]
  );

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

  // Hydrate strictly from MySQL when configured.
  // Only fall back to localStorage when the server explicitly reports MySQL is unconfigured.
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      // Always purge old cached snapshots that caused ghost data after DB flushes
      clearLegacyCrmLocalStorage();

      let bootstrapRes: Response;
      try {
        bootstrapRes = await fetch('/api/crm/bootstrap', {
          cache: 'no-store',
          credentials: 'include',
          headers: buildAuthHeaders(false),
        });
      } catch {
        if (!cancelled) {
          storageModeRef.current = 'mysql-error';
          mysqlEnabledRef.current = false;
          setDbError('Could not reach the server to load database records.');
          setData((prev) => ({
            ...prev,
            roles: [],
            staff: [],
            locations: [],
            institutions: [],
            visits: [],
            quotations: [],
          }));
          setHydrated(true);
        }
        return;
      }

      if (bootstrapRes.status === 401) {
        if (!cancelled) logout();
        return;
      }

      const json = (await bootstrapRes.json().catch(() => ({}))) as {
        configured?: boolean;
        connected?: boolean;
        code?: string;
        error?: string;
        data?: PersistedData;
      };

      if (cancelled) return;

      if (bootstrapRes.ok && json.connected && json.data) {
        mysqlEnabledRef.current = true;
        storageModeRef.current = 'mysql';
        setDbError(null);
        clearAllCrmLocalStorage();
        const incomingSettings = json.data.companySettings;
        setData({
          ...json.data,
          roles: Array.isArray(json.data.roles) ? json.data.roles : [],
          staff: Array.isArray(json.data.staff) ? json.data.staff : [],
          locations: Array.isArray(json.data.locations) ? json.data.locations : [],
          institutions: Array.isArray(json.data.institutions) ? json.data.institutions : [],
          visits: Array.isArray(json.data.visits) ? json.data.visits : [],
          quotations: Array.isArray(json.data.quotations) ? json.data.quotations : [],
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

      // If MySQL IS configured on the server but unreachable/errored, never show stale localStorage or default rows
      if (json.configured !== false) {
        mysqlEnabledRef.current = false;
        storageModeRef.current = 'mysql-error';
        const errMsg = json.error || 'Database connection failed. Not showing cached data.';
        setDbError(errMsg);
        setData((prev) => ({
          ...prev,
          roles: [],
          staff: [],
          locations: [],
          institutions: [],
          visits: [],
          quotations: [],
        }));
        setHydrated(true);
        showToast(errMsg, 'warning');
        return;
      }

      // MySQL env vars are explicitly NOT configured — use clean browser storage
      mysqlEnabledRef.current = false;
      storageModeRef.current = 'local';
      setDbError(null);
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedData>;
          if (parsed.staff && parsed.locations && parsed.institutions) {
            setData({
              roles: parsed.roles?.length ? parsed.roles : INITIAL_ROLES,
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
              nextQuoteNum: parsed.nextQuoteNum ?? 1001,
              nextOrderNum: parsed.nextOrderNum ?? 1001,
              nextVisitNum: parsed.nextVisitNum ?? 1001,
            });
          }
        }
      } catch {
        // ignore corrupted storage
      } finally {
        if (!cancelled) {
          setHydrated(true);
          showToast('MySQL is not connected — using browser-only temporary storage.', 'warning');
        }
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [buildAuthHeaders, logout, showToast, bootstrapAttempt]);

  // Persist to localStorage ONLY when MySQL is explicitly unconfigured.
  // Never cache database records or plaintext staff passwords in browser storage.
  useEffect(() => {
    if (!hydrated || storageModeRef.current !== 'local') return;
    try {
      const sanitized: PersistedData = {
        ...data,
        staff: data.staff.map((s) => ({ ...s, password: '' })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // storage quota exceeded or blocked
    }
  }, [data, hydrated]);

  const saveRole = useCallback(
    (input: Omit<CustomRole, 'id'> & { id?: string }): CustomRole => {
      const id = input.id || `role-${Date.now()}`;
      const saved: CustomRole = {
        ...input,
        id,
        name: input.name.trim(),
        description: input.description.trim(),
      };
      setData((prev) => {
        const exists = prev.roles.some((r) => r.id === id);
        const nextRoles = exists
          ? prev.roles.map((r) => (r.id === id ? saved : r))
          : [...prev.roles, saved];
        // Keep linked staff role names in sync when a role is renamed
        const nextStaff = exists
          ? prev.staff.map((s) => (s.roleId === id ? { ...s, role: saved.name } : s))
          : prev.staff;
        return { ...prev, roles: nextRoles, staff: nextStaff };
      });
      void syncApi('/api/crm/roles', 'POST', saved);
      showToast(input.id ? `Updated role: ${saved.name}` : `Created role: ${saved.name}`);
      return saved;
    },
    [showToast, syncApi]
  );

  const deleteRole = useCallback(
    (roleId: string): { ok: boolean; error?: string } => {
      const assignedCount = data.staff.filter((s) => s.roleId === roleId).length;
      if (assignedCount > 0) {
        const msg = `Cannot delete role — ${assignedCount} staff member${assignedCount === 1 ? ' is' : 's are'} assigned to it.`;
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }
      const target = data.roles.find((r) => r.id === roleId);
      setData((prev) => ({
        ...prev,
        roles: prev.roles.filter((r) => r.id !== roleId),
      }));
      void syncApi('/api/crm/roles', 'DELETE', { id: roleId });
      showToast(`Deleted role: ${target?.name ?? 'role'}`, 'info');
      return { ok: true };
    },
    [data.roles, data.staff, showToast, syncApi]
  );

  const saveStaff = useCallback(
    (member: Omit<StaffMember, 'id' | 'initials'> & { id?: string }) => {
      const initials = getInitials(member.name);
      const id = member.id || `staff-${Date.now()}`;
      const cleanEmail = member.email.trim().toLowerCase();
      const trimmedPassword = member.password?.trim() || undefined;
      setData((prev) => {
        if (member.id) {
          return {
            ...prev,
            staff: prev.staff.map((s) =>
              s.id === member.id
                ? { ...s, ...member, email: cleanEmail, password: '', initials }
                : s
            ),
          };
        }
        const newStaff: StaffMember = {
          ...member,
          id,
          email: cleanEmail,
          password: '',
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
        email: cleanEmail,
        ...(trimmedPassword ? { password: trimmedPassword } : {}),
        role: member.role,
        roleId: member.roleId ?? null,
        reportingDesignation: member.reportingDesignation ?? 'Executive',
        reportingManagerId: member.reportingManagerId ?? null,
        locationIds: member.locationIds,
        active: member.active,
      });
      void syncStaffAuthMemory({
        action: 'upsert',
        id,
        email: cleanEmail,
        name: member.name,
        ...(trimmedPassword ? { password: trimmedPassword } : {}),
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
      const closedByStaffId = closing ? (staffId || authUser.id) : null;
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
    [authUser.id, data.institutions, showToast, syncApi]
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
        visits: [
          newVisit,
          ...prev.visits.map((v) =>
            v.institutionId === input.institutionId && v.nextVisitDate
              ? { ...v, nextVisitDate: '' }
              : v
          ),
        ],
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
        visits: prev.visits.map((v) =>
          v.institutionId === institutionId && v.nextVisitDate ? { ...v, nextVisitDate: '' } : v
        ),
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
      void syncApi('/api/crm/visits', 'PATCH', {
        institutionId,
        nextVisitDate: '',
      });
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

  const applyPostOrderAction = useCallback(
    (params: {
      institutionId: string;
      action: 'close' | 'schedule' | 'keep_open';
      nextVisitDate?: string;
      staffId?: string;
      visitId?: string;
    }) => {
      const { institutionId, action, nextVisitDate, staffId, visitId } = params;
      const inst = data.institutions.find((i) => i.id === institutionId);
      const schoolLabel = inst?.name ?? 'School';

      if (action === 'close') {
        const closedAt = getTodayISO();
        const actorId = staffId || activeStaffId || authUser.id;
        setData((prev) => ({
          ...prev,
          visits: prev.visits.map((v) =>
            v.institutionId === institutionId && v.nextVisitDate ? { ...v, nextVisitDate: '' } : v
          ),
          institutions: prev.institutions.map((i) =>
            i.id === institutionId
              ? { ...i, status: 'Closed', closedByStaffId: actorId, closedAt }
              : i
          ),
        }));
        void syncApi('/api/crm/visits', 'PATCH', {
          institutionId,
          nextVisitDate: '',
        });
        void syncApi('/api/crm/institutions', 'PATCH', {
          id: institutionId,
          status: 'Closed',
          closedByStaffId: actorId,
          closedAt,
        });
        showToast(`${schoolLabel} closed — past orders & visit history kept safe.`);
        return;
      }

      if (action === 'keep_open') {
        setData((prev) => ({
          ...prev,
          visits: prev.visits.map((v) =>
            v.institutionId === institutionId && v.nextVisitDate ? { ...v, nextVisitDate: '' } : v
          ),
        }));
        void syncApi('/api/crm/visits', 'PATCH', {
          institutionId,
          nextVisitDate: '',
        });
        showToast(`${schoolLabel} kept open with pending follow-ups cleared.`, 'info');
        return;
      }

      const targetDate = nextVisitDate || getOffsetDateISO(30);
      setData((prev) => {
        const matchingVisits = prev.visits.filter((v) => v.institutionId === institutionId);
        let targetVisit = visitId ? matchingVisits.find((v) => v.id === visitId) : undefined;
        if (!targetVisit && matchingVisits.length > 0) {
          targetVisit = matchingVisits.reduce((latest, curr) =>
            curr.date > latest.date || (curr.date === latest.date && curr.id > latest.id)
              ? curr
              : latest
          );
        }
        return {
          ...prev,
          visits: prev.visits.map((v) => {
            if (v.institutionId !== institutionId) return v;
            if (targetVisit && v.id === targetVisit.id) {
              return { ...v, nextVisitDate: targetDate };
            }
            return v.nextVisitDate ? { ...v, nextVisitDate: '' } : v;
          }),
        };
      });
      void syncApi('/api/crm/visits', 'PATCH', {
        institutionId,
        nextVisitDate: targetDate,
        ...(visitId ? { visitId } : {}),
      });
      showToast(`Next order follow-up for ${schoolLabel} scheduled on ${formatDisplayDate(targetDate)}`);
    },
    [activeStaffId, authUser.id, data.institutions, showToast, syncApi]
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
                orderStage: q.orderStage ?? 'Confirmed',
                orderStageUpdatedAt: orderConfirmedAt,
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
      if (existing.institutionId) {
        const linkedInst = data.institutions.find((i) => i.id === existing.institutionId);
        setPendingPostOrder({
          institutionId: existing.institutionId,
          schoolName: linkedInst?.name || existing.customerName || 'this school',
          orderNo,
          staffId: existing.preparedByStaffId,
          visitId: existing.visitId,
        });
      }
      return orderNo;
    },
    [data.institutions, data.nextOrderNum, data.quotations, showToast, syncApi]
  );

  const updateOrderStage = useCallback(
    (quotationId: string, stage: OrderFulfillmentStage, notes?: string) => {
      if (isStaffUser) {
        showToast('Only Super Admin can update order fulfillment stages.', 'warning');
        return;
      }
      const existing = data.quotations.find((q) => q.id === quotationId);
      if (!existing || existing.deletedAt || existing.status !== 'Order Confirmed') return;
      const updatedAt = getTodayISO();
      const cleanNotes = notes !== undefined ? notes.trim() : existing.orderNotes;
      setData((prev) => ({
        ...prev,
        quotations: prev.quotations.map((q) =>
          q.id === quotationId
            ? {
                ...q,
                orderStage: stage,
                orderStageUpdatedAt: updatedAt,
                orderNotes: cleanNotes || undefined,
              }
            : q
        ),
      }));
      void syncApi('/api/crm/quotations', 'PATCH', {
        action: 'update_stage',
        quotationId,
        orderStage: stage,
        orderStageUpdatedAt: updatedAt,
        orderNotes: cleanNotes || '',
      });
      showToast(`Order ${existing.orderNo || existing.quoteNo} marked as ${stage}`);
    },
    [data.quotations, isStaffUser, showToast, syncApi]
  );

  const moveQuotationToBin = useCallback(
    (quotationId: string) => {
      if (isStaffUser) {
        showToast('Only Super Admin can move orders or quotations to Bin.', 'warning');
        return;
      }
      const existing = data.quotations.find((q) => q.id === quotationId);
      if (!existing || existing.deletedAt) return;
      const deletedAt = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        quotations: prev.quotations.map((q) =>
          q.id === quotationId ? { ...q, deletedAt } : q
        ),
      }));
      void syncApi('/api/crm/quotations', 'PATCH', {
        action: 'trash',
        quotationId,
        deletedAt,
      });
      showToast(`Moved ${existing.orderNo || existing.quoteNo} to Bin`, 'info');
    },
    [data.quotations, isStaffUser, showToast, syncApi]
  );

  const restoreQuotationFromBin = useCallback(
    (quotationId: string) => {
      if (isStaffUser) {
        showToast('Only Super Admin can restore records from Bin.', 'warning');
        return;
      }
      const existing = data.quotations.find((q) => q.id === quotationId);
      if (!existing || !existing.deletedAt) return;
      setData((prev) => ({
        ...prev,
        quotations: prev.quotations.map((q) =>
          q.id === quotationId ? { ...q, deletedAt: undefined } : q
        ),
      }));
      void syncApi('/api/crm/quotations', 'PATCH', {
        action: 'restore',
        quotationId,
      });
      showToast(`Restored ${existing.orderNo || existing.quoteNo} from Bin`);
    },
    [data.quotations, isStaffUser, showToast, syncApi]
  );

  const permanentlyDeleteQuotation = useCallback(
    (quotationId: string) => {
      if (isStaffUser) {
        showToast('Only Super Admin can permanently delete records.', 'warning');
        return;
      }
      const existing = data.quotations.find((q) => q.id === quotationId);
      if (!existing) return;
      if (!existing.deletedAt) {
        showToast('Move the record to Bin before deleting permanently.', 'warning');
        return;
      }
      setData((prev) => ({
        ...prev,
        quotations: prev.quotations.filter((q) => q.id !== quotationId),
        visits: prev.visits.map((v) =>
          v.quotationId === quotationId ? { ...v, quotationId: undefined } : v
        ),
      }));
      if (activeQuotationId === quotationId) {
        setActiveQuotationId(null);
      }
      void syncApi('/api/crm/quotations', 'DELETE', { quotationId });
      showToast(`Permanently deleted ${existing.orderNo || existing.quoteNo}`, 'info');
    },
    [activeQuotationId, data.quotations, isStaffUser, showToast, syncApi]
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

  const flushAllData = useCallback(async (): Promise<boolean> => {
    if (isStaffUser) return false;
    try {
      const res = await fetch('/api/crm/reset', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(false),
      });
      if (res.status === 401) {
        logout();
        return false;
      }
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(errJson.error || 'Could not flush server data.', 'error');
        return false;
      }
    } catch {
      showToast('Could not reach server to flush data.', 'error');
      return false;
    }

    clearAllCrmLocalStorage();

    setActiveStaffIdState('');
    setActiveQuotationId(null);
    setActiveInstitutionForVisit(null);
    setData((prev) => ({
      roles: prev.roles.length > 0 ? prev.roles : INITIAL_ROLES,
      staff: [],
      locations: INITIAL_LOCATIONS,
      institutions: [],
      visits: [],
      quotations: [],
      companySettings: prev.companySettings,
      nextQuoteNum: 1001,
      nextOrderNum: 1001,
      nextVisitNum: 1001,
    }));
    showToast('All data flushed. Only Bengaluru East location remains.');
    return true;
  }, [buildAuthHeaders, isStaffUser, logout, showToast]);

  const value = useMemo<CrmContextValue>(
    () => ({
      hydrated,
      dbError,
      retryDbConnect,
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
      roles: data.roles,
      staff: data.staff,
      locations: data.locations,
      institutions: data.institutions,
      visits: data.visits,
      quotations: data.quotations,
      companySettings: data.companySettings,
      isAdminAuth: !isStaffUser,
      currentRole,
      effectivePermissions,
      hasManagementAccess,
      can,
      toast,
      showToast,
      dismissToast,
      saveRole,
      deleteRole,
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
      pendingPostOrder,
      openPostOrderModal,
      dismissPostOrderModal,
      applyPostOrderAction,
      createQuotationFromContext,
      saveQuotation,
      convertQuotationToOrder,
      updateOrderStage,
      moveQuotationToBin,
      restoreQuotationFromBin,
      permanentlyDeleteQuotation,
      openQuotationEditor,
      openQuotationPreview,
      updateCompanySettings,
      resetCompanySettings,
      flushAllData,
    }),
    [
      hydrated,
      dbError,
      retryDbConnect,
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
      isStaffUser,
      currentRole,
      effectivePermissions,
      hasManagementAccess,
      can,
      toast,
      showToast,
      dismissToast,
      saveRole,
      deleteRole,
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
      pendingPostOrder,
      openPostOrderModal,
      dismissPostOrderModal,
      applyPostOrderAction,
      createQuotationFromContext,
      saveQuotation,
      convertQuotationToOrder,
      updateOrderStage,
      moveQuotationToBin,
      restoreQuotationFromBin,
      permanentlyDeleteQuotation,
      openQuotationEditor,
      openQuotationPreview,
      updateCompanySettings,
      resetCompanySettings,
      flushAllData,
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
