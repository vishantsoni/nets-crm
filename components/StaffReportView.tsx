'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BadgeCheck,
  CalendarClock,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  MapPin,
  Percent,
  Search,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { useAuth } from './AuthContext';
import {
  downloadCSV,
  formatINR,
  formatINRCompact,
  getInitials,
} from '@/lib/format';
import {
  AnalyticsPeriod,
  computeStaffAnalytics,
  StaffStatusFilter,
} from '@/lib/staff-analytics';
import {
  ActivityTrendChart,
  ConversionAndStatusCard,
  FocusProductsAndGpsCard,
  PerformanceComparisonChart,
  ZoneAnalyticsChart,
} from './StaffAnalyticsCharts';
import { StaffDetailDrawer } from './StaffDetailDrawer';

type SortKey =
  | 'name'
  | 'totalAssigned'
  | 'visitsCompleted'
  | 'followupsTomorrow'
  | 'totalQuotesVal'
  | 'ordersClosed'
  | 'winRatePct'
  | 'closedPct';

export function StaffReportView() {
  const { user } = useAuth();
  const { staff, locations, institutions, visits, quotations, showToast } = useCrm();

  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [zoneId, setZoneId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StaffStatusFilter>('active');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('totalQuotesVal');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  const analytics = useMemo(
    () =>
      computeStaffAnalytics({
        staff,
        locations,
        institutions,
        visits,
        quotations,
        period,
        zoneId,
        statusFilter,
        search,
      }),
    [staff, locations, institutions, visits, quotations, period, zoneId, statusFilter, search]
  );

  const sortedRows = useMemo(() => {
    const list = [...analytics.rows];
    list.sort((a, b) => {
      if (sortKey === 'name') {
        const cmp = a.member.name.localeCompare(b.member.name);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const diff = Number(a[sortKey]) - Number(b[sortKey]);
      return sortDir === 'asc' ? diff : -diff;
    });
    return list;
  }, [analytics.rows, sortKey, sortDir]);

  const selectedRow = useMemo(
    () => (selectedStaffId ? analytics.rows.find((r) => r.member.id === selectedStaffId) ?? null : null),
    [analytics.rows, selectedStaffId]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-40" aria-hidden="true" />;
    }
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
    ) : (
      <ArrowUp className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
    );
  };

  const handleExportExcel = () => {
    downloadCSV(
      'nets_staff_wise_analytics.csv',
      [
        'Staff Name',
        'Role',
        'Status',
        'Assigned Zones',
        'Total Assigned',
        'Visits Completed',
        'GPS Compliance %',
        'Outside Meetings',
        'Follow-ups Tomorrow',
        'Quotations Count',
        'Quotations Value (INR)',
        'Orders Closed',
        'Quote Win Rate %',
        'Open Leads',
        'Closed Leads',
        'Closure %',
      ],
      sortedRows.map((r) => [
        r.member.name,
        r.member.role,
        r.member.active ? 'Active' : 'Inactive',
        r.zoneNames,
        r.totalAssigned,
        r.visitsCompleted,
        `${r.gpsCompliancePct}%`,
        r.outsideMeetingsCount,
        r.followupsTomorrow,
        r.totalQuotesCount,
        Math.round(r.totalQuotesVal),
        r.ordersClosed,
        `${r.winRatePct}%`,
        r.openTotal,
        r.closedTotal,
        `${r.closedPct}%`,
      ])
    );
    showToast('Staff-Wise Analytics CSV downloaded.');
  };

  const periodLabel =
    period === 'today'
      ? 'Today'
      : period === '7d'
        ? 'Last 7 Days'
        : period === 'all'
          ? 'All Time'
          : 'This Month';

  const topId = analytics.topPerformer?.member.id;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Top Filter Toolbar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <select
            aria-label="Date range"
            value={period}
            onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
            className="pl-2.5 pr-6 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="month">This Month</option>
            <option value="all">All Time</option>
            <option value="7d">Last 7 Days</option>
            <option value="today">Today</option>
          </select>

          <select
            aria-label="Filter by zone"
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            className="pl-2.5 pr-6 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer max-w-[165px]"
          >
            <option value="all">All Zones ({locations.length})</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by staff status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StaffStatusFilter)}
            className="pl-2.5 pr-6 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="active">Active Reps</option>
            <option value="all">All Reps</option>
            <option value="inactive">Inactive</option>
          </select>

          <div className="relative flex-1 min-w-[170px] max-w-xs">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rep or zone..."
              aria-label="Search representative or zone"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface placeholder:text-on-surface-variant text-[13px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <div className="hidden sm:flex w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold items-center justify-center shrink-0">
            {getInitials(user?.name || 'Admin')}
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6 pb-16 flex flex-col gap-5 flex-1 min-w-0">
        {/* Heading Row */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="font-headline text-[22px] sm:text-[26px] leading-tight text-on-surface">
              Staff-Wise Analytics Dashboard
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant mt-0.5">
              {periodLabel} performance across {analytics.rows.length} representative
              {analytics.rows.length === 1 ? '' : 's'} · Click any rep for detailed drill-down
            </p>
          </div>
        </div>

        {/* Executive KPI Summary Grid */}
        <section
          aria-label="Summary Analytics KPIs"
          className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Visits Completed
              </span>
              <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-[26px] leading-tight text-on-surface tabular-nums">
                {analytics.totalVisits.toLocaleString('en-IN')}
              </p>
              <p className="text-[11.5px] text-on-surface-variant tabular-nums">
                Avg {analytics.avgVisitsPerRep} / active rep
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Quoted Value
              </span>
              <FileText className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-[24px] leading-tight text-primary tabular-nums">
                {formatINRCompact(analytics.totalQuotesValue)}
              </p>
              <p className="text-[11.5px] text-on-surface-variant tabular-nums">
                {analytics.totalQuotesCount} quotes · avg {formatINRCompact(analytics.avgQuoteValue)}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Confirmed Orders
              </span>
              <BadgeCheck className="w-4 h-4 text-emerald-accent shrink-0" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-[26px] leading-tight text-on-emerald-container tabular-nums">
                {analytics.totalOrders.toLocaleString('en-IN')}
              </p>
              <p className="text-[11.5px] text-on-surface-variant tabular-nums">
                Est. {formatINRCompact(analytics.confirmedOrderValue)}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Win &amp; Closure
              </span>
              <Percent className="w-4 h-4 text-emerald-accent shrink-0" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-[26px] leading-tight text-on-surface tabular-nums">
                {analytics.winRatePct}%
              </p>
              <p className="text-[11.5px] text-on-surface-variant tabular-nums">
                {analytics.overallClosurePct}% schools closed
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl p-4 border flex flex-col justify-between gap-1.5 ${
              analytics.totalTomorrowFollowUps > 0
                ? 'bg-warning-container/70 border-warning/40'
                : 'bg-surface-container-lowest border-outline-variant'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className={`text-[12px] font-semibold ${
                  analytics.totalTomorrowFollowUps > 0
                    ? 'text-on-warning-container'
                    : 'text-on-surface-variant'
                }`}
              >
                Follow-Ups Due
              </span>
              <CalendarClock
                className={`w-4 h-4 shrink-0 ${
                  analytics.totalTomorrowFollowUps > 0 ? 'text-warning' : 'text-on-surface-variant'
                }`}
                aria-hidden="true"
              />
            </div>
            <div>
              <p
                className={`font-display text-[26px] leading-tight tabular-nums ${
                  analytics.totalTomorrowFollowUps > 0
                    ? 'text-on-warning-container'
                    : 'text-on-surface'
                }`}
              >
                {analytics.totalTomorrowFollowUps}
              </p>
              <p
                className={`text-[11.5px] tabular-nums ${
                  analytics.totalTomorrowFollowUps > 0
                    ? 'text-on-warning-container/80'
                    : 'text-on-surface-variant'
                }`}
              >
                {analytics.totalOpen} open leads active
              </p>
            </div>
          </div>

          {/* Top Performer Spotlight */}
          <button
            type="button"
            disabled={!analytics.topPerformer}
            onClick={() =>
              analytics.topPerformer && setSelectedStaffId(analytics.topPerformer.member.id)
            }
            className="text-left bg-primary text-on-primary rounded-xl p-4 flex flex-col justify-between gap-1.5 cursor-pointer hover:opacity-95 disabled:opacity-60 transition-opacity"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[12px] font-semibold opacity-90">Top Performer</span>
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
            </div>
            {analytics.topPerformer ? (
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-tight truncate">
                  {analytics.topPerformer.member.name}
                </p>
                <p className="text-[12px] opacity-85 tabular-nums mt-0.5 truncate">
                  {formatINRCompact(analytics.topPerformer.totalQuotesVal)} ·{' '}
                  {analytics.topPerformer.ordersClosed} orders
                </p>
              </div>
            ) : (
              <p className="text-[13px] opacity-80">No data</p>
            )}
          </button>
        </section>

        {/* Primary Charts Row */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 min-w-0">
            <PerformanceComparisonChart rows={sortedRows} />
          </div>
          <div className="xl:col-span-5 min-w-0">
            <ConversionAndStatusCard
              slices={analytics.quoteStatusSlices}
              totalAssigned={analytics.totalAssigned}
              totalVisits={analytics.totalVisits}
              totalQuotesCount={analytics.totalQuotesCount}
              totalOrders={analytics.totalOrders}
            />
          </div>
        </section>

        {/* Secondary Analytics Row */}
        <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          <ZoneAnalyticsChart zoneRows={analytics.zoneRows} />
          <ActivityTrendChart trend={analytics.visitTrend} />
          <div className="lg:col-span-2 xl:col-span-1 min-w-0">
            <FocusProductsAndGpsCard
              focusProducts={analytics.focusProducts}
              gpsCompliancePct={analytics.gpsCompliancePct}
              totalGpsVerified={analytics.totalGpsVerified}
              totalOutsideMeetings={analytics.totalOutsideMeetings}
            />
          </div>
        </section>

        {/* Interactive Sortable Leaderboard Table / Mobile Cards */}
        <section
          aria-label="Representative Leaderboard"
          className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-on-surface">
                Representative Leaderboard
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Click any column header to sort, or tap a representative to open their full report
              </p>
            </div>
            <span className="text-[12px] font-semibold text-primary tabular-nums">
              {sortedRows.length} shown
            </span>
          </div>

          {sortedRows.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-on-surface-variant">
              No representatives match your current filters.
            </div>
          ) : (
            <>
              {/* Mobile Staff Performance Cards */}
              <div className="md:hidden divide-y divide-outline-variant">
                {sortedRows.map((r, idx) => (
                  <button
                    key={r.member.id}
                    type="button"
                    onClick={() => setSelectedStaffId(r.member.id)}
                    className="w-full text-left p-4 flex flex-col gap-3 hover:bg-surface cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums ${
                            idx === 0
                              ? 'bg-primary text-on-primary'
                              : idx < 3
                                ? 'bg-primary-container text-primary'
                                : 'bg-surface-container-low text-on-surface-variant'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="w-9 h-9 rounded-full bg-primary-container text-primary text-[12px] font-semibold flex items-center justify-center shrink-0">
                          {r.member.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-on-surface truncate">
                            {r.member.name}
                          </p>
                          <p className="text-[12px] text-on-surface-variant truncate">
                            {r.zoneNames}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[12px] bg-surface rounded-lg p-3 border border-outline-variant tabular-nums">
                      <div>
                        <span className="text-on-surface-variant block">Assigned / Visits</span>
                        <span className="font-semibold text-on-surface text-[13.5px]">
                          {r.totalAssigned} / {r.visitsCompleted}
                        </span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block">Quoted Value</span>
                        <span className="font-semibold text-primary text-[13.5px]">
                          {formatINR(r.totalQuotesVal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block">Orders / Win Rate</span>
                        <span className="font-semibold text-on-emerald-container text-[13px]">
                          {r.ordersClosed} ({r.winRatePct}%)
                        </span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block">Tomorrow Follow-Ups</span>
                        <span className="font-semibold text-on-surface text-[13px]">
                          {r.followupsTomorrow}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[12px] tabular-nums">
                        <span className="text-on-surface-variant">{r.openTotal} Open</span>
                        <span className="font-semibold text-on-emerald-container">
                          {r.closedTotal} Closed ({r.closedPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-primary-container overflow-hidden">
                        <div
                          className="h-full bg-emerald-accent rounded-full"
                          style={{ width: `${r.closedPct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Desktop Sortable Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant w-10">
                        #
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant">
                        <button
                          type="button"
                          onClick={() => toggleSort('name')}
                          className="inline-flex items-center gap-1 cursor-pointer hover:text-on-surface"
                        >
                          Representative {renderSortIcon('name')}
                        </button>
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('totalAssigned')}
                          className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-on-surface ml-auto"
                        >
                          Assigned {renderSortIcon('totalAssigned')}
                        </button>
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('visitsCompleted')}
                          className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-on-surface ml-auto"
                        >
                          Visits {renderSortIcon('visitsCompleted')}
                        </button>
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('followupsTomorrow')}
                          className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-on-surface ml-auto"
                        >
                          Tomorrow {renderSortIcon('followupsTomorrow')}
                        </button>
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('totalQuotesVal')}
                          className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-on-surface ml-auto"
                        >
                          Quotations {renderSortIcon('totalQuotesVal')}
                        </button>
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('ordersClosed')}
                          className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-on-surface ml-auto"
                        >
                          Orders {renderSortIcon('ordersClosed')}
                        </button>
                      </th>
                      <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort('winRatePct')}
                          className="inline-flex items-center justify-end gap-1 cursor-pointer hover:text-on-surface ml-auto"
                        >
                          Win Rate {renderSortIcon('winRatePct')}
                        </button>
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant min-w-[200px]">
                        <button
                          type="button"
                          onClick={() => toggleSort('closedPct')}
                          className="inline-flex items-center gap-1 cursor-pointer hover:text-on-surface"
                        >
                          Open vs Closed {renderSortIcon('closedPct')}
                        </button>
                      </th>
                      <th className="px-3 py-3 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {sortedRows.map((r, idx) => {
                      const isTop = r.member.id === topId;
                      return (
                        <tr
                          key={r.member.id}
                          onClick={() => setSelectedStaffId(r.member.id)}
                          className="hover:bg-surface cursor-pointer transition-colors"
                        >
                          <td className="px-4 py-3.5">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-semibold inline-flex items-center justify-center tabular-nums ${
                                idx === 0
                                  ? 'bg-primary text-on-primary'
                                  : idx < 3
                                    ? 'bg-primary-container text-primary'
                                    : 'bg-surface-container-low text-on-surface-variant'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-full bg-primary-container text-primary text-[12px] font-semibold flex items-center justify-center shrink-0">
                                {r.member.initials}
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className="text-[14px] font-semibold text-on-surface whitespace-nowrap inline-flex items-center gap-1.5">
                                  {r.member.name}
                                  {isTop && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-container text-on-emerald-container">
                                      Top
                                    </span>
                                  )}
                                </span>
                                <span className="text-[12px] text-on-surface-variant truncate max-w-[190px]">
                                  {r.zoneNames}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right text-[14px] text-on-surface tabular-nums">
                            {r.totalAssigned}
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <div className="flex flex-col items-end tabular-nums">
                              <span className="text-[14px] font-semibold text-on-surface">
                                {r.visitsCompleted}
                              </span>
                              <span className="text-[11px] text-on-surface-variant">
                                {r.gpsCompliancePct}% GPS
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right text-[13px] font-semibold text-primary tabular-nums">
                            {r.followupsTomorrow}
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <div className="flex flex-col items-end tabular-nums">
                              <span className="text-[14px] font-semibold text-on-surface">
                                {formatINR(r.totalQuotesVal)}
                              </span>
                              <span className="text-[11.5px] text-on-surface-variant">
                                {r.totalQuotesCount} quotes
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right text-[14px] font-semibold text-on-emerald-container tabular-nums">
                            {r.ordersClosed}
                          </td>
                          <td className="px-3 py-3.5 text-right tabular-nums">
                            <span
                              className={`text-[12px] font-semibold px-2 py-0.5 rounded ${
                                r.winRatePct >= 60
                                  ? 'bg-emerald-container text-on-emerald-container'
                                  : r.winRatePct >= 35
                                    ? 'bg-primary-container text-on-primary-container'
                                    : 'bg-surface-container-low text-on-surface-variant'
                              }`}
                            >
                              {r.winRatePct}%
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-[12px] tabular-nums">
                                <span className="text-on-surface-variant">{r.openTotal} Open</span>
                                <span className="font-semibold text-on-emerald-container">
                                  {r.closedTotal} Closed ({r.closedPct}%)
                                </span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-primary-container overflow-hidden">
                                <div
                                  className="h-full bg-emerald-accent rounded-full"
                                  style={{ width: `${r.closedPct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <ChevronRight className="w-4 h-4 text-on-surface-variant inline-block" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </main>

      {/* Deep-Dive Representative Drawer */}
      <AnimatePresence>
        {selectedRow && (
          <StaffDetailDrawer
            key={selectedRow.member.id}
            row={selectedRow}
            onClose={() => setSelectedStaffId(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
