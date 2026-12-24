'use client';

import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ClipboardList,
  Download,
  FileText,
  FilterX,
  Home,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { OrderAnalyticsSection } from './OrderAnalyticsSection';
import {
  computeQuotationTotals,
  downloadCSV,
  formatDisplayDate,
  formatINRCompact,
  getOffsetDateISO,
  getTodayISO,
} from '@/lib/format';
import { VisitRecord } from '@/lib/types';

export function AdminDashboardView() {
  const {
    staff,
    locations,
    institutions,
    visits,
    quotations,
    showToast,
    openQuotationPreview,
    createQuotationFromContext,
    toggleInstitutionStatus,
    isAdminAuth,
    updateOrderStage,
    setAdminView,
  } = useCrm();

  const [dateRange, setDateRange] = useState<'today' | '7d' | 'month' | 'all'>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Open' | 'Closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVisit, setSelectedVisit] = useState<VisitRecord | null>(null);
  const [fullLogOpen, setFullLogOpen] = useState(false);

  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const instMap = useMemo(() => new Map(institutions.map((i) => [i.id, i])), [institutions]);

  const todayISO = getTodayISO();
  const weekAgoISO = getOffsetDateISO(-7);
  const monthAgoISO = getOffsetDateISO(-30);

  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visits.filter((v) => {
      const inst = instMap.get(v.institutionId);
      const st = staffMap.get(v.staffId);
      const loc = locMap.get(v.locationId);
      if (!inst) return false;

      if (dateRange === 'today' && v.date !== todayISO) return false;
      if (dateRange === '7d' && v.date < weekAgoISO) return false;
      if (dateRange === 'month' && v.date < monthAgoISO) return false;

      if (locationFilter !== 'all' && v.locationId !== locationFilter) return false;
      if (staffFilter !== 'all' && v.staffId !== staffFilter) return false;
      if (statusFilter !== 'all' && inst.status !== statusFilter) return false;

      if (q) {
        const hay = `${inst.name} ${loc?.name ?? ''} ${st?.name ?? ''} ${v.contactPerson} ${v.visitCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    visits,
    instMap,
    staffMap,
    locMap,
    dateRange,
    todayISO,
    weekAgoISO,
    monthAgoISO,
    locationFilter,
    staffFilter,
    statusFilter,
    searchQuery,
  ]);

  // Dynamic KPIs
  const kpis = useMemo(() => {
    const todayVisits = visits.filter((v) => v.date === todayISO);
    const gpsCount = todayVisits.filter((v) => v.gpsVerified).length;
    const outsideCount = todayVisits.filter((v) => v.isOutsideMeeting).length;
    const activeQuotes = quotations.filter((q) => !q.deletedAt);
    const totalQuoteVal = activeQuotes.reduce(
      (sum, q) => sum + computeQuotationTotals(q.items, q.otherCharges).grandTotal,
      0
    );
    const confirmedOrders = activeQuotes.filter(
      (q) => q.status === 'Order Confirmed' && q.orderStage !== 'Cancelled'
    );
    const confirmedVal = confirmedOrders.reduce(
      (sum, q) => sum + computeQuotationTotals(q.items, q.otherCharges).grandTotal,
      0
    );
    const openCount = institutions.filter((i) => i.status === 'Open').length;
    const convRate =
      activeQuotes.length > 0 ? Math.round((confirmedOrders.length / activeQuotes.length) * 100) : 0;

    return {
      totalLeads: institutions.length,
      openLeads: openCount,
      todayVisitsCount: todayVisits.length,
      gpsCount,
      outsideCount,
      totalQuoteVal,
      quotesCount: activeQuotes.length,
      confirmedOrdersCount: confirmedOrders.length,
      confirmedVal,
      convRate,
    };
  }, [institutions, visits, quotations, todayISO]);

  const handleExportCSV = () => {
    const headers = [
      'Visit Code',
      'Institution Name',
      'Location',
      'Assigned Staff',
      'Date',
      'Punch-In Time',
      'Latitude',
      'Longitude',
      'Outside Meeting',
      'Meeting Place',
      'Status',
      'Next Visit Date',
      'Order Status',
    ];
    const rows = filteredVisits.map((v) => {
      const inst = instMap.get(v.institutionId);
      const st = staffMap.get(v.staffId);
      const loc = locMap.get(v.locationId);
      return [
        v.visitCode,
        inst?.name ?? '',
        loc?.name ?? '',
        st?.name ?? '',
        v.date,
        v.timeLabel,
        v.punchLat,
        v.punchLng,
        v.isOutsideMeeting ? 'Yes' : 'No',
        v.meetingPlaceNote ?? '',
        inst?.status ?? 'Open',
        v.nextVisitDate || 'Completed',
        v.orderStatus,
      ];
    });
    downloadCSV(`nets_all_report_${todayISO}.csv`, headers, rows);
    showToast(`Exported All Report (${rows.length} records) as CSV`);
  };

  const handleViewQuote = (visit: VisitRecord) => {
    if (visit.quotationId) {
      openQuotationPreview(
        visit.quotationId,
        visit.orderStatus === 'order_confirmed' ? 'order' : 'quotation'
      );
    } else {
      createQuotationFromContext({
        institutionId: visit.institutionId,
        visitId: visit.id,
        preparedByStaffId: visit.staffId,
      });
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Sticky Top Bar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 flex-1 min-w-0">
          <select
            aria-label="Date Range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
            className="w-full sm:w-auto pl-2.5 pr-6 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="all">All Dates</option>
            <option value="today">Today ({formatDisplayDate(todayISO)})</option>
            <option value="7d">Last 7 Days</option>
            <option value="month">This Month</option>
          </select>

          <select
            aria-label="Location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="w-full sm:w-auto pl-2.5 pr-6 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="all">All Locations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Staff Member"
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="col-span-2 sm:col-span-1 w-full sm:w-auto pl-2.5 pr-6 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="all">All Staff</option>
            {staff.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          <div className="col-span-2 sm:col-span-1 relative sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search institution, staff, quote..."
              aria-label="Search institution, staff, or quote"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface placeholder:text-on-surface-variant text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Admin Profile */}
        <div className="hidden sm:flex items-center gap-2.5 shrink-0">
          <div className="text-right hidden md:flex flex-col">
            <span className="text-[14px] font-semibold text-on-surface leading-tight">
              Arvind Kumar
            </span>
            <span className="text-[12px] text-on-surface-variant leading-tight">
              National Sales Admin
            </span>
          </div>
          <div
            aria-label="Admin profile Arvind Kumar"
            className="w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center shrink-0"
          >
            AK
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-4 sm:p-6 pb-16 flex flex-col gap-4 sm:gap-6 flex-1 min-w-0">
        {/* Heading Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="font-headline text-[22px] sm:text-[24px] leading-7 sm:leading-8 tracking-tight text-on-surface">
              Field Sales Operations
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant">
              Institutional visits, GPS punch-ins, outside meetings, and quotation pipeline
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export Report</span>
          </button>
        </div>

        {/* 4 KPI Cards Row */}
        <section
          aria-label="Key Performance Metrics"
          className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 items-stretch"
        >
          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-on-surface-variant">
                Total Assigned Leads
              </h2>
              <span className="w-8 h-8 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
              </span>
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-headline text-[26px] sm:text-[34px] leading-tight sm:leading-10 text-on-surface tabular-nums">
                {kpis.totalLeads}
              </span>
              <span className="text-[12px] font-semibold text-on-emerald-container tabular-nums">
                {kpis.openLeads} open
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant">
              Across {locations.length} active zones
            </p>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-on-surface-variant">
                Today&apos;s Live Visits
              </h2>
              <span className="w-8 h-8 rounded-lg bg-emerald-container text-on-emerald-container inline-flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" aria-hidden="true" />
              </span>
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-headline text-[26px] sm:text-[34px] leading-tight sm:leading-10 text-on-surface tabular-nums">
                {kpis.todayVisitsCount}
              </span>
              <span className="text-[12px] font-semibold text-on-emerald-container tabular-nums">
                {kpis.gpsCount} GPS Verified
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              {kpis.outsideCount} Faculty Residence meets
            </p>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-on-surface-variant">
                Quotations Sent (₹)
              </h2>
              <span className="w-8 h-8 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </span>
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-headline text-[26px] sm:text-[34px] leading-tight sm:leading-10 text-on-surface tabular-nums">
                {formatINRCompact(kpis.totalQuoteVal)}
              </span>
              <span className="text-[12px] font-semibold text-primary tabular-nums">
                {kpis.quotesCount} Quotes
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              Avg{' '}
              {formatINRCompact(
                kpis.quotesCount > 0 ? Math.round(kpis.totalQuoteVal / kpis.quotesCount) : 0
              )}{' '}
              per quotation
            </p>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-on-surface-variant">
                Orders Confirmed
              </h2>
              <span className="w-8 h-8 rounded-lg bg-emerald-container text-on-emerald-container inline-flex items-center justify-center shrink-0">
                <BadgeCheck className="w-4 h-4" aria-hidden="true" />
              </span>
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-headline text-[26px] sm:text-[34px] leading-tight sm:leading-10 text-on-surface tabular-nums">
                {kpis.confirmedOrdersCount}
              </span>
              <span className="text-[12px] font-semibold text-on-emerald-container tabular-nums">
                {formatINRCompact(kpis.confirmedVal)}
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              {kpis.convRate}% quote conversion
            </p>
          </article>
        </section>

        {/* Order Fulfillment Analytics & Recent / New Orders */}
        <OrderAnalyticsSection
          quotations={quotations}
          instMap={instMap}
          locMap={locMap}
          staffMap={staffMap}
          dateRange={dateRange}
          todayISO={todayISO}
          weekAgoISO={weekAgoISO}
          monthAgoISO={monthAgoISO}
          locationFilter={locationFilter}
          staffFilter={staffFilter}
          searchQuery={searchQuery}
          isAdminAuth={isAdminAuth}
          onUpdateStage={(id, stage) => updateOrderStage(id, stage)}
          onViewOrder={(id) => openQuotationPreview(id, 'order')}
          onViewAllOrders={() => setAdminView('quotations')}
        />

        {/* Split Layout: Left 8 Cols All Report | Right 4 Cols Live Activity Feed */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Filterable All Report Table */}
          <div className="lg:col-span-8 min-w-0">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h2 className="text-[16px] font-semibold text-on-surface">All Report</h2>
                  <span className="text-[12px] font-medium text-on-surface-variant tabular-nums">
                    {filteredVisits.length} {filteredVisits.length === 1 ? 'record' : 'records'}
                  </span>
                </div>
                <div
                  className="flex items-center gap-1 p-1 bg-surface-container-low rounded-lg"
                  role="group"
                  aria-label="Filter by status"
                >
                  {(['all', 'Open', 'Closed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {st === 'all' ? 'All' : st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Cards View */}
              <div className="md:hidden divide-y divide-outline-variant">
                {filteredVisits.map((v) => {
                  const inst = instMap.get(v.institutionId);
                  const loc = locMap.get(v.locationId);
                  const st = staffMap.get(v.staffId);
                  if (!inst) return null;
                  return (
                    <div key={v.id} className="p-4 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-on-surface leading-snug">
                            {inst.name}
                          </p>
                          <p className="text-[12px] text-on-surface-variant">
                            {loc?.name ?? '—'} · {st?.name ?? '—'}
                            {v.isOutsideMeeting ? ' · Outside Meeting' : ''}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            inst.status === 'Open'
                              ? 'text-on-emerald-container'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {inst.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-on-surface-variant">
                        <span className="font-mono tabular-nums text-on-surface">
                          {v.timeLabel} · {v.gpsVerified ? 'GPS Verified' : 'Pending GPS'}
                        </span>
                        <span className="tabular-nums">
                          Next: {v.nextVisitDate ? formatDisplayDate(v.nextVisitDate) : 'Completed'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setSelectedVisit(v)}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-[12px] font-semibold cursor-pointer"
                        >
                          View Visit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleViewQuote(v)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-primary text-[12px] font-semibold cursor-pointer"
                        >
                          {v.quotationId ? 'View Quote' : 'Create Quote'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th className="px-4 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Institution Name
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Location
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Assigned Staff
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant min-w-[130px]">
                        Punch-In &amp; GPS
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Status
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Next Visit
                      </th>
                      <th className="px-4 py-2.5 text-[12px] font-semibold text-on-surface-variant text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filteredVisits.map((v) => {
                      const inst = instMap.get(v.institutionId);
                      const loc = locMap.get(v.locationId);
                      const st = staffMap.get(v.staffId);
                      if (!inst) return null;
                      return (
                        <tr
                          key={v.id}
                          className="hover:bg-surface transition-colors"
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col">
                              <span className="text-[14px] font-semibold text-on-surface leading-snug">
                                {inst.name}
                              </span>
                              <span className="text-[12px] text-on-surface-variant">
                                {inst.subtitle || v.contactPerson}
                                {v.isOutsideMeeting && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="text-warning font-medium">
                                      Outside Meeting
                                    </span>
                                  </>
                                )}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-[13px] text-on-surface-variant whitespace-nowrap">
                            {loc?.name ?? '—'}
                          </td>
                          <td className="px-3 py-3.5 text-[13px] text-on-surface whitespace-nowrap">
                            {st?.name ?? '—'}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-mono text-[12px] text-on-surface tabular-nums">
                                {v.timeLabel}
                              </span>
                              <span className="text-[12px] font-medium text-on-emerald-container whitespace-nowrap">
                                {v.gpsVerified ? 'GPS Verified' : 'Pending GPS'}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span
                              className={`text-[12px] font-semibold ${
                                inst.status === 'Open'
                                  ? 'text-on-emerald-container'
                                  : 'text-on-surface-variant'
                              }`}
                            >
                              {inst.status}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                            {v.nextVisitDate ? formatDisplayDate(v.nextVisitDate) : 'Completed'}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedVisit(v)}
                                className="px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container text-[12px] font-semibold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer whitespace-nowrap"
                              >
                                View Visit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleViewQuote(v)}
                                className="px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-lowest text-primary text-[12px] font-semibold hover:bg-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {v.quotationId ? 'View Quote' : 'Create Quote'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredVisits.length === 0 && (
                <div className="p-10 text-center flex flex-col items-center gap-2">
                  <FilterX className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
                  <p className="text-[14px] font-semibold text-on-surface">
                    No matching visit reports
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    Adjust your location, staff, or status filters to view records.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Activity Feed */}
          <aside className="lg:col-span-4 min-w-0">
            <article className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col">
              <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold text-on-surface">Live Activity Feed</h2>
                  <p className="text-[12px] text-on-surface-variant">
                    Recent GPS punch-ins &amp; outside meetings
                  </p>
                </div>
              </header>

              <div className="divide-y divide-outline-variant">
                {visits.slice(0, 5).map((v) => {
                  const st = staffMap.get(v.staffId);
                  const inst = instMap.get(v.institutionId);
                  const loc = locMap.get(v.locationId);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVisit(v)}
                      className="w-full text-left p-4 hover:bg-surface transition-colors flex flex-col gap-1.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-full text-[12px] font-semibold flex items-center justify-center shrink-0 ${
                              v.isOutsideMeeting
                                ? 'bg-primary-container text-primary'
                                : 'bg-emerald-container text-on-emerald-container'
                            }`}
                          >
                            {st?.initials ?? 'ST'}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-on-surface truncate">
                              {st?.name ?? 'Field Rep'}
                            </p>
                            <p className="text-[12px] text-on-surface-variant truncate">
                              {v.isOutsideMeeting
                                ? `Met ${v.contactPerson}`
                                : `Punched in at ${inst?.name ?? 'School'}`}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[12px] text-on-surface-variant tabular-nums shrink-0">
                          {v.timeLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-10 text-[12px] text-on-surface-variant">
                        {v.isOutsideMeeting ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-primary">
                            <Home className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Faculty Residence</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-on-emerald-container">
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>GPS Verified</span>
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] tabular-nums">
                          {v.isOutsideMeeting
                            ? loc?.name ?? ''
                            : `${v.punchLat}° N, ${v.punchLng}° E`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <footer className="px-5 py-3 border-t border-outline-variant bg-surface flex items-center justify-between">
                <span className="text-[12px] text-on-surface-variant tabular-nums">
                  {visits.length} total logged visits
                </span>
                <button
                  type="button"
                  onClick={() => setFullLogOpen(true)}
                  className="text-[13px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  View Full Log
                </button>
              </footer>
            </article>
          </aside>
        </section>
      </main>

      {/* Visit Detail Slide-Over Drawer */}
      {selectedVisit && (() => {
        const inst = instMap.get(selectedVisit.institutionId);
        const st = staffMap.get(selectedVisit.staffId);
        const loc = locMap.get(selectedVisit.locationId);
        return (
          <div className="fixed inset-0 z-40 bg-on-surface/40 flex justify-end">
            <div className="flex-1" onClick={() => setSelectedVisit(null)} />
            <aside
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md bg-surface-container-lowest min-h-screen border-l border-outline-variant shadow-xl flex flex-col justify-between"
            >
              <div className="flex-1 overflow-y-auto">
                <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
                  <div>
                    <h2 className="font-headline text-[20px] text-on-surface">
                      Visit #{selectedVisit.visitCode}
                    </h2>
                    <p className="text-[12px] text-on-surface-variant tabular-nums">
                      {formatDisplayDate(selectedVisit.date)} · {selectedVisit.timeLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedVisit(null)}
                    aria-label="Close visit details"
                    className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </header>
                <div className="p-6 flex flex-col gap-5 text-[14px]">
                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-on-surface-variant">
                      Institution
                    </span>
                    <p className="text-[16px] font-semibold text-on-surface">{inst?.name}</p>
                    <p className="text-[13px] text-on-surface-variant">
                      {loc?.name} · {inst?.address}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-emerald-container text-on-emerald-container flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-semibold">Live GPS Punch-In</p>
                      <p className="font-mono text-[12px] tabular-nums">
                        {selectedVisit.punchLat}° N, {selectedVisit.punchLng}° E
                      </p>
                    </div>
                    <MapPin className="w-5 h-5 shrink-0" />
                  </div>

                  {selectedVisit.isOutsideMeeting && (
                    <div className="p-3.5 rounded-lg bg-warning-container border border-warning/30 text-on-warning-container">
                      <p className="text-[12px] font-semibold">Outside Meeting Location</p>
                      <p className="text-[13px] mt-0.5">
                        {selectedVisit.meetingPlaceNote || 'Faculty Residence'}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-outline-variant">
                    <div>
                      <span className="text-[12px] text-on-surface-variant">Met With</span>
                      <p className="font-semibold text-on-surface">{selectedVisit.contactPerson}</p>
                      <p className="text-[12px] text-on-surface-variant">
                        {selectedVisit.contactDesignation}
                      </p>
                    </div>
                    <div>
                      <span className="text-[12px] text-on-surface-variant">Mobile</span>
                      <p className="font-mono text-[13px] text-on-surface tabular-nums">
                        {selectedVisit.contactMobile}
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        Rep: {st?.name}
                      </p>
                    </div>
                  </div>

                  {(selectedVisit.principalName || selectedVisit.principalMobile) && (
                    <div className="pt-2 border-t border-outline-variant flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        Principal / Chair Person
                      </span>
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-on-surface">
                          {selectedVisit.principalName || '—'}
                        </span>
                        <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                          {selectedVisit.principalMobile || '—'}
                        </span>
                      </div>
                    </div>
                  )}

                  {selectedVisit.hods && selectedVisit.hods.some((h) => h.name || h.mobile) && (
                    <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        HOD Contacts
                      </span>
                      <div className="flex flex-col divide-y divide-outline-variant border border-outline-variant rounded-lg overflow-hidden">
                        {selectedVisit.hods
                          .filter((h) => h.name || h.mobile)
                          .map((hod) => (
                            <div
                              key={hod.id}
                              className="px-3 py-2 bg-surface flex items-center justify-between gap-2 text-[12px]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-on-surface truncate">
                                  {hod.subject}
                                </p>
                                <p className="text-on-surface-variant truncate">
                                  {hod.name || '—'}
                                </p>
                              </div>
                              <span className="font-mono text-on-surface tabular-nums shrink-0">
                                {hod.mobile || '—'}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {selectedVisit.studentCounts && selectedVisit.studentCounts.length > 0 && (
                    <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-on-surface-variant">
                          Student No — Streamwise
                        </span>
                        <span className="text-[12px] font-semibold text-primary tabular-nums">
                          Total:{' '}
                          {selectedVisit.studentCounts.reduce(
                            (sum, s) => sum + (s.count || 0),
                            0
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {selectedVisit.studentCounts.map((s) => (
                          <div
                            key={s.stream}
                            className="px-3 py-2 rounded-lg border border-outline-variant bg-surface flex items-center justify-between gap-2 text-[12px]"
                          >
                            <span className="text-on-surface-variant truncate">
                              {s.stream}
                            </span>
                            <span className="font-semibold text-on-surface tabular-nums">
                              {s.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-outline-variant flex flex-col gap-3">
                    <div>
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        Discussion
                      </span>
                      <p className="text-[13px] text-on-surface mt-0.5 leading-relaxed">
                        {selectedVisit.discussion}
                      </p>
                    </div>
                    <div>
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        Focus Products
                      </span>
                      <p className="text-[13px] text-on-surface mt-0.5">
                        {selectedVisit.focusProducts.join(' · ') || '—'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        Final Discussion
                      </span>
                      <p className="text-[13px] text-on-surface mt-0.5 leading-relaxed">
                        {selectedVisit.finalDiscussion}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-outline-variant">
                    <div>
                      <span className="text-[12px] text-on-surface-variant">Order Status</span>
                      <p className="font-semibold text-on-surface">
                        {selectedVisit.orderStatus === 'order_confirmed'
                          ? `Confirmed (${selectedVisit.orderNo || 'PO'})`
                          : selectedVisit.orderStatus === 'quotation_needed'
                            ? 'Quotation Needed'
                            : 'No Order'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[12px] text-on-surface-variant">Next Visit Plan</span>
                      <p className="font-semibold text-on-surface tabular-nums">
                        {selectedVisit.nextVisitDate
                          ? formatDisplayDate(selectedVisit.nextVisitDate)
                          : 'Completed'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <footer className="px-6 py-4 border-t border-outline-variant bg-surface flex items-center justify-between gap-2">
                {inst && (
                  <button
                    type="button"
                    onClick={() => {
                      toggleInstitutionStatus(inst.id, selectedVisit.staffId);
                      setSelectedVisit(null);
                    }}
                    className="px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer"
                  >
                    {inst.status === 'Open' ? 'Close Lead' : 'Reopen Lead'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const v = selectedVisit;
                    setSelectedVisit(null);
                    handleViewQuote(v);
                  }}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
                >
                  {selectedVisit.quotationId ? 'Preview Quotation' : 'Create Quotation'}
                </button>
              </footer>
            </aside>
          </div>
        );
      })()}

      {/* Full Visit Log Modal */}
      {fullLogOpen && (
        <div className="fixed inset-0 z-40 bg-on-surface/40 flex items-center justify-center p-4">
          <section className="w-full max-w-3xl bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
            <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[20px] text-on-surface">
                  Full GPS Activity Log
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  All field punch-ins and outside meetings ({visits.length} records)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullLogOpen(false)}
                className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="overflow-y-auto divide-y divide-outline-variant">
              {visits.map((v) => {
                const st = staffMap.get(v.staffId);
                const inst = instMap.get(v.institutionId);
                const loc = locMap.get(v.locationId);
                return (
                  <div key={v.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-on-surface truncate">
                        {st?.name} — {inst?.name}
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        {loc?.name} · {v.isOutsideMeeting ? `Outside: ${v.meetingPlaceNote}` : 'On-Campus Visit'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-[12px] text-on-surface tabular-nums">
                        {formatDisplayDate(v.date)} {v.timeLabel}
                      </p>
                      <p className="font-mono text-[11px] text-on-emerald-container tabular-nums">
                        {v.punchLat}° N, {v.punchLng}° E
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
