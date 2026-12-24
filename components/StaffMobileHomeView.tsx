'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BadgeCheck,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileText,
  Home,
  LocateFixed,
  LogOut,
  MapPin,
  Phone,
  Plus,
  School,
  Search,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { useAuth } from './AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import {
  formatDisplayDate,
  formatINR,
  computeQuotationTotals,
  getOffsetDateISO,
  getTodayISO,
} from '@/lib/format';
import {
  LocationZone,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  StaffTab,
} from '@/lib/types';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning,';
  if (hour < 17) return 'Good Afternoon,';
  return 'Good Evening,';
}

export function StaffMobileHomeView() {
  const { user, logout } = useAuth();
  const isStaffUser = user?.role === 'staff';
  const {
    staff,
    locations,
    institutions,
    visits,
    quotations,
    activeStaffId,
    setActiveStaffId,
    staffTab,
    setStaffTab,
    setAppMode,
    setAdminView,
    startPunchInVisit,
    addInstitution,
    createQuotationFromContext,
    openQuotationPreview,
    openQuotationEditor,
    showToast,
    can,
    currentRole,
    effectivePermissions,
    hasManagementAccess,
  } = useCrm();

  const canReadLocations = can('locations', 'read');
  const canAddSchool = can('locations', 'add');
  const canReadVisits = can('visits', 'read');
  const canAddVisit = can('visits', 'add');
  const canReadQuotes = can('quotations', 'read');
  const canAddQuote = can('quotations', 'add');
  const canEditQuote = can('quotations', 'edit');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('all');
  const [locatingId, setLocatingId] = useState<string | null>(null);
  const [showAddSchoolModal, setShowAddSchoolModal] = useState(false);

  const activeStaff = useMemo(
    () => staff.find((s) => s.id === activeStaffId) ?? staff[0],
    [staff, activeStaffId]
  );

  const assignedZones = useMemo(
    () => locations.filter((l) => activeStaff?.locationIds.includes(l.id)),
    [locations, activeStaff]
  );

  const assignedZoneIds = useMemo(
    () => new Set(assignedZones.map((z) => z.id)),
    [assignedZones]
  );

  const tomorrowISO = useMemo(() => getOffsetDateISO(1), []);
  const todayISO = useMemo(() => getTodayISO(), []);

  // Critical business rule: closed leads are strictly hidden from ALL staff
  const openAssignedSchools = useMemo(
    () =>
      institutions.filter(
        (inst) => inst.status === 'Open' && assignedZoneIds.has(inst.locationId)
      ),
    [institutions, assignedZoneIds]
  );

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return openAssignedSchools.filter((inst) => {
      if (selectedZoneId !== 'all' && inst.locationId !== selectedZoneId) return false;
      if (!q) return true;
      const zoneName = locations.find((l) => l.id === inst.locationId)?.name ?? '';
      const haystack = `${inst.name} ${inst.contactPerson} ${inst.address} ${zoneName}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [openAssignedSchools, selectedZoneId, searchQuery, locations]);

  // Keep only the single latest visit per institution so older visits never create duplicate follow-ups
  const latestVisitByInstitution = useMemo(() => {
    const map = new Map<string, (typeof visits)[number]>();
    for (const v of visits) {
      const existing = map.get(v.institutionId);
      if (!existing) {
        map.set(v.institutionId, v);
        continue;
      }
      // Compare date first, then id (timestamp-based) to reliably keep newest visit
      if (v.date > existing.date || (v.date === existing.date && v.id > existing.id)) {
        map.set(v.institutionId, v);
      }
    }
    return map;
  }, [visits]);

  // 1-day-before Follow-Up Alert: latest visit per Open school with nextVisitDate === tomorrow
  const tomorrowFollowUps = useMemo(() => {
    return Array.from(latestVisitByInstitution.values())
      .filter((v) => {
        if (v.nextVisitDate !== tomorrowISO) return false;
        const inst = institutions.find((i) => i.id === v.institutionId);
        if (!inst || inst.status !== 'Open') return false;
        return v.staffId === activeStaff?.id || assignedZoneIds.has(inst.locationId);
      })
      .map((v) => ({
        visit: v,
        institution: institutions.find((i) => i.id === v.institutionId)!,
        location: locations.find((l) => l.id === v.locationId),
      }));
  }, [latestVisitByInstitution, tomorrowISO, institutions, activeStaff?.id, assignedZoneIds, locations]);

  // All upcoming follow-ups for Follow-Ups tab (1 latest follow-up per open school)
  const allUpcomingFollowUps = useMemo(() => {
    return Array.from(latestVisitByInstitution.values())
      .filter((v) => {
        if (!v.nextVisitDate) return false;
        const inst = institutions.find((i) => i.id === v.institutionId);
        if (!inst || inst.status !== 'Open') return false;
        return v.staffId === activeStaff?.id || assignedZoneIds.has(inst.locationId);
      })
      .sort((a, b) => a.nextVisitDate.localeCompare(b.nextVisitDate))
      .map((v) => ({
        visit: v,
        institution: institutions.find((i) => i.id === v.institutionId)!,
        location: locations.find((l) => l.id === v.locationId),
      }));
  }, [latestVisitByInstitution, institutions, activeStaff?.id, assignedZoneIds, locations]);

  // Quotes for this staff member (or assigned zones)
  const staffQuotes = useMemo(() => {
    return quotations.filter((q) => {
      if (q.deletedAt) return false;
      if (q.preparedByStaffId === activeStaff?.id) return true;
      if (q.institutionId) {
        const inst = institutions.find((i) => i.id === q.institutionId);
        if (inst && assignedZoneIds.has(inst.locationId)) return true;
      }
      return false;
    });
  }, [quotations, activeStaff?.id, institutions, assignedZoneIds]);

  // Quick stats
  const visitsTodayCount = useMemo(
    () =>
      visits.filter((v) => v.staffId === activeStaff?.id && v.date === todayISO).length +
      (activeStaff?.baselineVisits ? Math.min(2, activeStaff.baselineVisits) : 0),
    [visits, activeStaff, todayISO]
  );

  const quotesMadeCount = useMemo(
    () => staffQuotes.length,
    [staffQuotes]
  );

  const ordersCount = useMemo(
    () => staffQuotes.filter((q) => q.status === 'Order Confirmed' || Boolean(q.orderNo)).length,
    [staffQuotes]
  );

  const handlePunchIn = (institutionId: string) => {
    setLocatingId(institutionId);
    const finish = (coords?: { lat: number; lng: number }) => {
      setLocatingId(null);
      startPunchInVisit(institutionId, coords);
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      let settled = false;
      const fallbackTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          finish({ lat: 13.2602, lng: 76.4705 });
        }
      }, 1500);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!settled) {
            settled = true;
            clearTimeout(fallbackTimer);
            finish({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }
        },
        () => {
          if (!settled) {
            settled = true;
            clearTimeout(fallbackTimer);
            finish({ lat: 13.2602, lng: 76.4705 });
          }
        },
        { enableHighAccuracy: false, timeout: 1400, maximumAge: 60000 }
      );
    } else {
      finish({ lat: 13.2602, lng: 76.4705 });
    }
  };

  const handleSwitchStaff = (nextId: string) => {
    setActiveStaffId(nextId);
    setSelectedZoneId('all');
    const nextMember = staff.find((s) => s.id === nextId);
    if (nextMember) {
      showToast(`Switched active rep to ${nextMember.name}`, 'info');
    }
  };

  const goBackToAdmin = () => {
    setAppMode('admin');
    setAdminView('dashboard');
  };

  const navItems: Array<{ id: StaffTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Home', icon: Home },
    ...(canReadVisits ? [{ id: 'followups' as StaffTab, label: 'Follow-Ups', icon: CalendarClock }] : []),
    ...(canReadQuotes ? [{ id: 'quotes' as StaffTab, label: 'Quotes', icon: FileText }] : []),
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const effectiveTab: StaffTab = navItems.some((n) => n.id === staffTab) ? staffTab : 'home';
  const navGridClass =
    navItems.length === 2 ? 'grid-cols-2' : navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-4';

  const shortTomorrowLabel = formatDisplayDate(tomorrowISO).replace(/\s+\d{4}$/, '');

  return (
    <div className="min-h-screen bg-surface-container-low/60 flex justify-center">
      <div className="min-h-screen w-full max-w-md flex flex-col bg-surface border-x border-outline-variant relative shadow-sm">
        {/* Top Mobile Header */}
        <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center text-[12px] font-semibold shrink-0">
              {activeStaff?.initials ?? 'AS'}
            </div>
            <div className="min-w-0">
              <p className="text-[12px] text-on-surface-variant leading-tight">
                {getGreeting()}
              </p>
              <h1 className="text-[15px] font-semibold text-on-surface leading-tight truncate">
                {activeStaff?.name ?? 'Field Representative'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-container text-on-emerald-container text-[11px] font-semibold whitespace-nowrap">
              <LocateFixed className="w-3 h-3 shrink-0" aria-hidden="true" />
              GPS Ready
            </span>
            {isStaffUser ? (
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-outline-variant bg-surface text-on-surface-variant hover:text-error hover:bg-error-container/40 text-[11px] font-semibold cursor-pointer"
              >
                <LogOut className="w-3 h-3" aria-hidden="true" />
                Logout
              </button>
            ) : (
              <button
                type="button"
                onClick={goBackToAdmin}
                title="Back to Admin Console"
                aria-label="Back to Admin Console"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low text-[11px] font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                Admin
              </button>
            )}
          </div>
        </header>

        {/* Admin Role Preview Banner */}
        {!isStaffUser && activeStaff && (
          <div className="bg-primary-container border-b border-outline-variant px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-on-primary-container">
            <span className="inline-flex items-center gap-1.5 truncate">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                Previewing role: {currentRole?.name ?? activeStaff.role}
              </span>
            </span>
            <button
              type="button"
              onClick={goBackToAdmin}
              className="underline cursor-pointer shrink-0"
            >
              Exit
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <main className="flex-1 px-4 pt-4 pb-24 flex flex-col gap-4">
          {effectiveTab === 'home' && (
            <motion.div
              key="tab-home"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col gap-4"
            >
              {/* Prominent Amber Alert Banner: Tomorrow's Follow-Ups */}
              {canReadVisits && tomorrowFollowUps.length > 0 && (
                <section
                  aria-labelledby="followups-heading"
                  className="rounded-xl bg-warning-container border border-warning p-4 flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-warning text-on-warning flex items-center justify-center shrink-0">
                        <BellRing className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <h2
                        id="followups-heading"
                        className="text-[14px] font-semibold text-on-warning-container truncate"
                      >
                        Tomorrow&apos;s Follow-Ups ({tomorrowFollowUps.length})
                      </h2>
                    </div>
                    <span className="text-[12px] font-semibold text-on-warning-container tabular-nums whitespace-nowrap">
                      {shortTomorrowLabel}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {tomorrowFollowUps.map(({ visit, institution, location }) => (
                      <div
                        key={visit.id}
                        className="bg-surface-container-lowest rounded-lg border border-outline-variant px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-on-surface truncate">
                            {institution.name}
                          </p>
                          <p className="text-[12px] text-on-surface-variant truncate">
                            {institution.contactPerson} · {location?.name ?? 'Zone'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={`tel:${institution.phone.replace(/\s+/g, '')}`}
                            onClick={(e) => {
                              e.preventDefault();
                              showToast(
                                `Calling ${institution.contactPerson} (${institution.phone})`,
                                'info'
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold hover:bg-surface-container-low"
                          >
                            <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            Call
                          </a>
                          {canAddVisit && (
                            <button
                              type="button"
                              onClick={() => handlePunchIn(institution.id)}
                              className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-primary text-on-primary text-[12px] font-semibold cursor-pointer hover:opacity-95"
                            >
                              View
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Quick Stats Grid — filtered by role */}
              {(canReadLocations || canReadVisits || canReadQuotes) && (
                <section aria-label="Quick Stats" className="grid grid-cols-2 gap-2.5">
                  {canReadLocations && (
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[12px] font-semibold text-on-surface-variant">
                          Open Schools
                        </span>
                        <School className="w-4 h-4 text-primary" aria-hidden="true" />
                      </div>
                      <span className="font-display text-[28px] leading-tight text-on-surface tabular-nums">
                        {openAssignedSchools.length}
                      </span>
                    </div>
                  )}

                  {canReadVisits && (
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[12px] font-semibold text-on-surface-variant">
                          Visits Today
                        </span>
                        <MapPin className="w-4 h-4 text-emerald-accent" aria-hidden="true" />
                      </div>
                      <span className="font-display text-[28px] leading-tight text-on-surface tabular-nums">
                        {visitsTodayCount}
                      </span>
                    </div>
                  )}

                  {canReadQuotes && (
                    <>
                      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[12px] font-semibold text-on-surface-variant">
                            Quotes Made
                          </span>
                          <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
                        </div>
                        <span className="font-display text-[28px] leading-tight text-on-surface tabular-nums">
                          {quotesMadeCount}
                        </span>
                      </div>

                      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[12px] font-semibold text-on-surface-variant">
                            Orders
                          </span>
                          <BadgeCheck className="w-4 h-4 text-emerald-accent" aria-hidden="true" />
                        </div>
                        <span className="font-display text-[28px] leading-tight text-on-surface tabular-nums">
                          {ordersCount}
                        </span>
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* Assigned Open Schools */}
              {!canReadLocations ? (
                <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 text-center flex flex-col items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-primary" aria-hidden="true" />
                  <h2 className="text-[15px] font-semibold text-on-surface">
                    Schools list restricted
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    Your role ({currentRole?.name ?? 'Assigned Role'}) does not have Read access to Locations &amp; Schools.
                  </p>
                </section>
              ) : (
              <section aria-labelledby="open-schools-heading" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2
                      id="open-schools-heading"
                      className="text-[16px] font-semibold text-on-surface"
                    >
                      Assigned Open Schools
                    </h2>
                    <span className="text-[11px] text-on-surface-variant whitespace-nowrap">
                      Closed leads hidden
                    </span>
                  </div>
                  {canAddSchool && (
                    <button
                      type="button"
                      onClick={() => setShowAddSchoolModal(true)}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[12px] font-semibold hover:opacity-95 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add School</span>
                    </button>
                  )}
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search school, contact, or area..."
                    aria-label="Search assigned open schools"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Horizontal Location Filter Chips */}
                <div
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
                  role="tablist"
                  aria-label="Filter by location"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedZoneId === 'all'}
                    onClick={() => setSelectedZoneId('all')}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedZoneId === 'all'
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    All Zones ({assignedZones.length})
                  </button>
                  {assignedZones.map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      role="tab"
                      aria-selected={selectedZoneId === zone.id}
                      onClick={() => setSelectedZoneId(zone.id)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        selectedZoneId === zone.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {zone.name}
                    </button>
                  ))}
                </div>

                {/* Open Schools Cards */}
                <div className="flex flex-col gap-2.5">
                  {filteredSchools.length === 0 ? (
                    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 text-center flex flex-col items-center gap-2.5">
                      <CheckCircle2 className="w-6 h-6 text-emerald-accent" aria-hidden="true" />
                      <p className="text-[14px] font-semibold text-on-surface">
                        No open schools found
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        {canAddSchool
                          ? 'Not in the list? Add a new school you visited to log your report.'
                          : 'No open schools assigned in this zone yet.'}
                      </p>
                      {canAddSchool && (
                        <button
                          type="button"
                          onClick={() => setShowAddSchoolModal(true)}
                          className="mt-1 inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Add New School</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredSchools.map((inst) => {
                      const zone = locations.find((l) => l.id === inst.locationId);
                      const isLocating = locatingId === inst.id;
                      return (
                        <article
                          key={inst.id}
                          className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-[15px] font-semibold text-on-surface leading-snug">
                                {inst.name}
                              </h3>
                              <p className="text-[12px] text-on-surface-variant mt-0.5">
                                {inst.address} · {zone?.name ?? 'Zone'}
                              </p>
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-container text-on-emerald-container text-[11px] font-semibold whitespace-nowrap shrink-0">
                              Open
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-outline-variant text-[12px]">
                            <span className="inline-flex items-center gap-1.5 text-on-surface">
                              <User className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                              {inst.contactPerson}
                            </span>
                            <a
                              href={`tel:${inst.phone.replace(/\s+/g, '')}`}
                              onClick={(e) => {
                                e.preventDefault();
                                showToast(`Calling ${inst.contactPerson} (${inst.phone})`, 'info');
                              }}
                              className="inline-flex items-center gap-1 text-primary font-medium tabular-nums"
                            >
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              {inst.phone}
                            </a>
                          </div>

                          {canAddVisit && (
                            <button
                              type="button"
                              disabled={isLocating}
                              onClick={() => handlePunchIn(inst.id)}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-accent text-on-emerald text-[13px] font-semibold cursor-pointer hover:opacity-95 disabled:opacity-70 transition-opacity"
                            >
                              <LocateFixed className="w-4 h-4" aria-hidden="true" />
                              <span>
                                {isLocating ? 'Capturing GPS...' : 'Punch-In / Start Visit'}
                              </span>
                            </button>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
              )}
            </motion.div>
          )}

          {effectiveTab === 'followups' && canReadVisits && (
            <motion.div
              key="tab-followups"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col gap-3"
            >
              <div>
                <h2 className="text-[18px] font-display text-on-surface">
                  Upcoming Follow-Ups
                </h2>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  Scheduled follow-up visits for open leads in your zones.
                </p>
              </div>

              {allUpcomingFollowUps.length === 0 ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 text-center text-[13px] text-on-surface-variant">
                  No upcoming follow-ups scheduled for open schools.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {allUpcomingFollowUps.map(({ visit, institution, location }) => {
                    const isTomorrow = visit.nextVisitDate === tomorrowISO;
                    return (
                      <article
                        key={visit.id}
                        className={`rounded-xl border p-3.5 flex flex-col gap-2.5 ${
                          isTomorrow
                            ? 'bg-warning-container border-warning'
                            : 'bg-surface-container-lowest border-outline-variant'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-[14px] font-semibold text-on-surface truncate">
                              {institution.name}
                            </h3>
                            <p className="text-[12px] text-on-surface-variant truncate">
                              {institution.contactPerson} · {location?.name ?? 'Zone'}
                            </p>
                          </div>
                          <span
                            className={`text-[12px] font-semibold tabular-nums whitespace-nowrap ${
                              isTomorrow ? 'text-on-warning-container' : 'text-primary'
                            }`}
                          >
                            {isTomorrow ? 'Tomorrow' : formatDisplayDate(visit.nextVisitDate)}
                          </span>
                        </div>
                        <p className="text-[12px] text-on-surface line-clamp-2">
                          {visit.finalDiscussion || visit.discussion}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              showToast(
                                `Calling ${institution.contactPerson} (${institution.phone})`,
                                'info'
                              )
                            }
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] font-semibold cursor-pointer"
                          >
                            <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            Call
                          </button>
                          {canAddVisit && (
                            <button
                              type="button"
                              onClick={() => handlePunchIn(institution.id)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold cursor-pointer"
                            >
                              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                              Punch-In Visit
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {effectiveTab === 'quotes' && canReadQuotes && (
            <motion.div
              key="tab-quotes"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[18px] font-display text-on-surface">
                    Quotes & Orders
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    {staffQuotes.length} document{staffQuotes.length === 1 ? '' : 's'} linked to your zones
                  </p>
                </div>
                {canAddQuote && (
                  <button
                    type="button"
                    onClick={() =>
                      createQuotationFromContext({
                        preparedByStaffId: activeStaff?.id,
                        institutionId: openAssignedSchools[0]?.id,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-primary text-on-primary text-[12px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    New Quote
                  </button>
                )}
              </div>

              {staffQuotes.length === 0 ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 text-center text-[13px] text-on-surface-variant">
                  No quotations created yet for this staff member.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {staffQuotes.map((q) => {
                    const totals = computeQuotationTotals(q.items, q.otherCharges);
                    const isOrder = q.status === 'Order Confirmed' || Boolean(q.orderNo);
                    return (
                      <article
                        key={q.id}
                        className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[12px] font-semibold text-primary">
                              {q.quoteNo}
                            </p>
                            <h3 className="text-[14px] font-semibold text-on-surface truncate">
                              {q.customerName || 'Draft Institution'}
                            </h3>
                            <p className="text-[12px] text-on-surface-variant tabular-nums">
                              {formatDisplayDate(q.date)} · {formatINR(totals.grandTotal)}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded whitespace-nowrap ${
                              isOrder
                                ? 'bg-emerald-container text-on-emerald-container'
                                : 'bg-primary-container text-on-primary-container'
                            }`}
                          >
                            {isOrder ? q.orderNo ?? 'Order' : q.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 pt-1.5 border-t border-outline-variant">
                          {canEditQuote && (
                            <button
                              type="button"
                              onClick={() => openQuotationEditor(q.id, true)}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold cursor-pointer hover:bg-surface-container-low"
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openQuotationPreview(q.id, 'quotation')}
                            className={`flex-1 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                              isOrder
                                ? 'border border-primary bg-surface text-primary hover:bg-primary-container'
                                : 'bg-primary text-on-primary hover:opacity-95'
                            }`}
                          >
                            Quote PDF
                          </button>
                          {isOrder && (
                            <button
                              type="button"
                              onClick={() => openQuotationPreview(q.id, 'order')}
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold cursor-pointer hover:opacity-95"
                            >
                              Order PDF
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {effectiveTab === 'profile' && (
            <motion.div
              key="tab-profile"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col gap-3"
            >
              {/* Active Rep Summary */}
              <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center text-[15px] font-semibold shrink-0">
                    {activeStaff?.initials ?? 'AS'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-semibold text-on-surface truncate">
                      {activeStaff?.name}
                    </h2>
                    <p className="text-[12px] font-semibold text-primary truncate">
                      {currentRole?.name ?? activeStaff?.role}
                      {activeStaff?.reportingDesignation
                        ? ` · ${activeStaff.reportingDesignation}`
                        : ''}
                    </p>
                    <p className="text-[12px] text-on-surface-variant tabular-nums">
                      {activeStaff?.phone} · {activeStaff?.email}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-outline-variant">
                  <p className="text-[12px] font-semibold text-on-surface-variant mb-1.5">
                    Assigned Locations ({assignedZones.length})
                  </p>
                  <p className="text-[13px] text-on-surface leading-relaxed">
                    {assignedZones.length > 0
                      ? assignedZones.map((z) => z.name).join(' · ')
                      : 'No locations assigned yet'}
                  </p>
                </div>

                {/* Role Permissions Summary */}
                <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                  <p className="text-[12px] font-semibold text-on-surface-variant inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                    Your Role Access
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {PERMISSION_MODULES.map((mod) => {
                      const row = effectivePermissions[mod.id];
                      const allowed = PERMISSION_ACTIONS.filter((a) => row?.[a]);
                      if (allowed.length === 0) return null;
                      return (
                        <div
                          key={mod.id}
                          className="flex items-center justify-between gap-2 text-[12px] bg-surface rounded-lg px-2.5 py-1.5 border border-outline-variant"
                        >
                          <span className="font-medium text-on-surface truncate">{mod.label}</span>
                          <span className="text-[11px] font-semibold text-primary capitalize shrink-0">
                            {allowed.join(' · ')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Management Console shortcut for staff with Dashboard/Staff/Roles/Settings read access */}
              {isStaffUser && hasManagementAccess && (
                <button
                  type="button"
                  onClick={() => setAppMode('admin')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-on-primary text-[13px] font-semibold cursor-pointer hover:opacity-95"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Open Management Console
                </button>
              )}

              {/* Staff Switcher & Admin return — visible ONLY when Admin previews Staff Mobile View */}
              {!isStaffUser && (
                <>
                  <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" aria-hidden="true" />
                      <h3 className="text-[14px] font-semibold text-on-surface">
                        Switch Active Field Rep
                      </h3>
                    </div>
                    <p className="text-[12px] text-on-surface-variant">
                      Preview assigned open schools as another rep. Closing a lead hides it from every rep assigned to that zone.
                    </p>

                    <div className="flex flex-col gap-1.5 pt-1">
                      {staff
                        .filter((s) => s.active)
                        .map((member) => {
                          const isCurrent = member.id === activeStaff?.id;
                          const memberZones = member.locationIds
                            .map((id) => locations.find((l) => l.id === id)?.name)
                            .filter(Boolean)
                            .slice(0, 2)
                            .join(', ');
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => handleSwitchStaff(member.id)}
                              className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'border-primary bg-primary-container text-on-primary-container'
                                  : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold truncate">{member.name}</p>
                                <p className="text-[11px] opacity-80 truncate">
                                  {memberZones || 'No zones'}
                                </p>
                              </div>
                              {isCurrent && (
                                <span className="text-[11px] font-semibold shrink-0">Active</span>
                              )}
                            </button>
                          );
                        })}
                    </div>
                  </section>

                  <button
                    type="button"
                    onClick={goBackToAdmin}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-on-primary text-[13px] font-semibold cursor-pointer hover:opacity-95"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Switch to Admin Console
                  </button>
                </>
              )}

              {/* Install App (PWA) */}
              <PWAInstallButton variant="full" />

              {/* Sign Out */}
              <button
                type="button"
                onClick={logout}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error hover:border-error/40 text-[13px] font-semibold cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Sign Out
              </button>
            </motion.div>
          )}
        </main>

        {/* Sticky Bottom Mobile Navigation */}
        <nav
          aria-label="Staff Mobile Navigation"
          className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface-container-lowest border-t border-outline-variant px-4 py-2 grid ${navGridClass} gap-1`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = effectiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStaffTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-1 rounded-lg cursor-pointer transition-colors ${
                  active ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <AnimatePresence>
          {canAddSchool && showAddSchoolModal && (
            <AddSchoolModal
              assignedZones={assignedZones}
              defaultZoneId={
                selectedZoneId !== 'all' && assignedZoneIds.has(selectedZoneId)
                  ? selectedZoneId
                  : assignedZones[0]?.id ?? ''
              }
              onClose={() => setShowAddSchoolModal(false)}
              onSave={(payload, startVisitNow) => {
                const res = addInstitution(payload);
                if (!res.ok) return false;
                setShowAddSchoolModal(false);
                if (startVisitNow && res.institution) {
                  handlePunchIn(res.institution.id);
                }
                return true;
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

interface AddSchoolModalProps {
  assignedZones: LocationZone[];
  defaultZoneId: string;
  onClose: () => void;
  onSave: (
    payload: {
      name: string;
      subtitle?: string;
      locationId: string;
      address: string;
      contactPerson: string;
      designation: string;
      phone: string;
      gstin?: string;
      state?: string;
    },
    startVisitNow: boolean
  ) => boolean;
}

function AddSchoolModal({
  assignedZones,
  defaultZoneId,
  onClose,
  onSave,
}: AddSchoolModalProps) {
  const initialZone = assignedZones.find((z) => z.id === defaultZoneId) ?? assignedZones[0];
  const defaultState =
    initialZone && /bengaluru|bangalore|karnataka/i.test(`${initialZone.name} ${initialZone.city}`)
      ? 'Karnataka (Code: 29)'
      : '';

  const [locationId, setLocationId] = useState(initialZone?.id ?? '');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [designation, setDesignation] = useState('Principal');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [state, setState] = useState(defaultState);
  const [error, setError] = useState<string | null>(null);

  const submit = (startVisitNow: boolean) => {
    setError(null);
    if (!locationId) {
      setError('No location zone is assigned to your account yet. Contact Admin.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter the school or institution name.');
      return;
    }
    if (!address.trim()) {
      setError('Please enter the school address or area.');
      return;
    }
    if (!contactPerson.trim()) {
      setError('Please enter Principal or contact person name.');
      return;
    }
    if (!phone.trim()) {
      setError('Please enter a contact mobile or phone number.');
      return;
    }

    const ok = onSave(
      {
        name: name.trim(),
        subtitle: 'Added by Field Rep',
        locationId,
        address: address.trim(),
        contactPerson: contactPerson.trim(),
        designation: designation.trim() || 'Principal',
        phone: phone.trim(),
        gstin: gstin.trim().toUpperCase() || undefined,
        state: state.trim() || undefined,
      },
      startVisitNow
    );
    if (!ok) {
      setError('A school with this name already exists in the selected zone.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-school-modal-title"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-on-surface/40"
      />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.18 }}
        className="relative z-10 w-full max-w-md max-h-[90dvh] bg-surface-container-lowest rounded-t-2xl sm:rounded-2xl border border-outline-variant shadow-xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3.5 border-b border-outline-variant flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="add-school-modal-title"
              className="text-[16px] font-semibold text-on-surface"
            >
              Add New School
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Add an unlisted school in your assigned zone
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add school dialog"
            className="w-9 h-9 rounded-lg border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 flex flex-col gap-3">
          {assignedZones.length === 0 ? (
            <div className="rounded-xl bg-warning-container border border-warning p-3.5 text-[13px] text-on-warning-container">
              No locations are assigned to your profile yet. Please ask your Admin to assign a zone before adding a school.
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-lg bg-error-container border border-error/30 px-3 py-2 text-[12px] font-medium text-on-error-container">
                  {error}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="staff-school-zone"
                  className="text-[12px] font-semibold text-on-surface-variant"
                >
                  Location Zone *
                </label>
                <select
                  id="staff-school-zone"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none"
                >
                  {assignedZones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name} ({zone.zoneCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="staff-school-name"
                  className="text-[12px] font-semibold text-on-surface-variant"
                >
                  School / Institution Name *
                </label>
                <input
                  id="staff-school-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., National Public School"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="staff-school-address"
                  className="text-[12px] font-semibold text-on-surface-variant"
                >
                  Address / Area *
                </label>
                <input
                  id="staff-school-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g., Indiranagar 100ft Road, Bengaluru"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="staff-school-contact"
                    className="text-[12px] font-semibold text-on-surface-variant"
                  >
                    Contact Person *
                  </label>
                  <input
                    id="staff-school-contact"
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Principal name"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="staff-school-desig"
                    className="text-[12px] font-semibold text-on-surface-variant"
                  >
                    Designation
                  </label>
                  <input
                    id="staff-school-desig"
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Principal"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="staff-school-phone"
                  className="text-[12px] font-semibold text-on-surface-variant"
                >
                  Phone / Mobile Number *
                </label>
                <input
                  id="staff-school-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., 9845012345"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="staff-school-gstin"
                    className="text-[12px] font-semibold text-on-surface-variant"
                  >
                    GSTIN (Optional)
                  </label>
                  <input
                    id="staff-school-gstin"
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest font-mono text-[13px] uppercase focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="staff-school-state"
                    className="text-[12px] font-semibold text-on-surface-variant"
                  >
                    State (Optional)
                  </label>
                  <input
                    id="staff-school-state"
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g., Karnataka (Code: 29)"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface-container-lowest grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={assignedZones.length === 0}
            onClick={() => submit(false)}
            className="min-h-[42px] px-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-container-low disabled:opacity-40 cursor-pointer"
          >
            Add Only
          </button>
          <button
            type="button"
            disabled={assignedZones.length === 0}
            onClick={() => submit(true)}
            className="min-h-[42px] px-3 py-2 rounded-lg bg-emerald-accent text-on-emerald text-[13px] font-semibold hover:opacity-95 disabled:opacity-40 cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <LocateFixed className="w-4 h-4 shrink-0" />
            <span>Save &amp; Visit</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
