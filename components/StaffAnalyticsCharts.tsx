'use client';

import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LocateFixed, MapPin, PackageCheck, TrendingUp } from 'lucide-react';
import { formatINR, formatINRCompact } from '@/lib/format';
import {
  FocusProductRow,
  QuoteStatusSlice,
  StaffAnalyticsRow,
  ZoneAnalyticsRow,
} from '@/lib/staff-analytics';

type ComparisonMetric = 'revenue' | 'activity' | 'orders';
type BreakdownTab = 'status' | 'funnel';

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function CustomChartTooltip({
  active,
  payload,
  label,
  isCurrency = false,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  isCurrency?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 shadow-md text-[12px]">
      {label && <p className="font-semibold text-on-surface mb-1.5">{label}</p>}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: entry.color || '#1E3A8A' }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-on-surface tabular-nums">
              {isCurrency
                ? formatINR(Number(entry.value ?? 0))
                : Number(entry.value ?? 0).toLocaleString('en-IN')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PerformanceComparisonChart({ rows }: { rows: StaffAnalyticsRow[] }) {
  const [metric, setMetric] = useState<ComparisonMetric>('revenue');

  const chartData = rows.map((r) => ({
    name: r.member.name.split(' ')[0],
    fullName: r.member.name,
    quotesValue: Math.round(r.totalQuotesVal),
    confirmedValue: Math.round(r.confirmedOrdersVal),
    visits: r.visitsCompleted,
    followUps: r.followupsTomorrow,
    quotesCount: r.totalQuotesCount,
    orders: r.ordersClosed,
  }));

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col gap-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-on-surface">
            Representative Performance Comparison
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            Compare pipeline value, visits, and conversions across filtered reps
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Comparison chart metric"
          className="inline-flex p-0.5 rounded-lg bg-surface-container-low border border-outline-variant"
        >
          {([
            { id: 'revenue', label: 'Value (₹)' },
            { id: 'activity', label: 'Visits' },
            { id: 'orders', label: 'Orders' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={metric === tab.id}
              onClick={() => setMetric(tab.id)}
              className={`px-2.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                metric === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-[13px] text-on-surface-variant">
          No representative data matches your current filters.
        </div>
      ) : (
        <div className="h-[270px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E0E3E5" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: '#444651' }}
                axisLine={{ stroke: '#E0E3E5' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#444651' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) =>
                  metric === 'revenue' ? formatINRCompact(val) : String(val)
                }
                width={metric === 'revenue' ? 62 : 34}
              />
              <Tooltip
                cursor={{ fill: '#EFF0FF', opacity: 0.5 }}
                content={<CustomChartTooltip isCurrency={metric === 'revenue'} />}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
              {metric === 'revenue' && (
                <>
                  <Bar
                    dataKey="quotesValue"
                    name="Quoted Value"
                    fill="#1E3A8A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="confirmedValue"
                    name="Confirmed Orders"
                    fill="#059669"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                </>
              )}
              {metric === 'activity' && (
                <>
                  <Bar
                    dataKey="visits"
                    name="Visits Completed"
                    fill="#1E3A8A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="followUps"
                    name="Tomorrow Follow-Ups"
                    fill="#95491C"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                </>
              )}
              {metric === 'orders' && (
                <>
                  <Bar
                    dataKey="quotesCount"
                    name="Quotations"
                    fill="#1E3A8A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="orders"
                    name="Orders Closed"
                    fill="#059669"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ConversionAndStatusCard({
  slices,
  totalAssigned,
  totalVisits,
  totalQuotesCount,
  totalOrders,
}: {
  slices: QuoteStatusSlice[];
  totalAssigned: number;
  totalVisits: number;
  totalQuotesCount: number;
  totalOrders: number;
}) {
  const [tab, setTab] = useState<BreakdownTab>('status');
  const totalLiveQuotes = slices.reduce((s, sl) => s + sl.count, 0);
  const nonZeroSlices = slices.filter((sl) => sl.count > 0);

  const funnelStages = [
    { label: 'Assigned Schools', value: totalAssigned, pct: 100, color: 'bg-primary' },
    {
      label: 'Visits Completed',
      value: totalVisits,
      pct: totalAssigned > 0 ? Math.min(100, Math.round((totalVisits / totalAssigned) * 100)) : 0,
      color: 'bg-[#3B82F6]',
    },
    {
      label: 'Quotations Issued',
      value: totalQuotesCount,
      pct: totalVisits > 0 ? Math.min(100, Math.round((totalQuotesCount / totalVisits) * 100)) : 0,
      color: 'bg-warning',
    },
    {
      label: 'Orders Confirmed',
      value: totalOrders,
      pct:
        totalQuotesCount > 0
          ? Math.min(100, Math.round((totalOrders / totalQuotesCount) * 100))
          : 0,
      color: 'bg-emerald-accent',
    },
  ];

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col gap-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-on-surface">
            Pipeline &amp; Conversion
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            {tab === 'status' ? 'Live quotations by stage' : 'End-to-end field conversion funnel'}
          </p>
        </div>

        <div className="inline-flex p-0.5 rounded-lg bg-surface-container-low border border-outline-variant">
          <button
            type="button"
            onClick={() => setTab('status')}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer ${
              tab === 'status'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Quotes Mix
          </button>
          <button
            type="button"
            onClick={() => setTab('funnel')}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer ${
              tab === 'funnel'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Funnel
          </button>
        </div>
      </div>

      {tab === 'status' ? (
        <div className="flex flex-col gap-3">
          {totalLiveQuotes === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-[13px] text-on-surface-variant">
              No quotations recorded for the selected filters.
            </div>
          ) : (
            <div className="h-[190px] w-full min-w-0 relative">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={nonZeroSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {nonZeroSlices.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomChartTooltip isCurrency />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[11px] font-medium text-on-surface-variant">Live Quotes</span>
                <span className="font-display text-[22px] text-on-surface leading-tight tabular-nums">
                  {totalLiveQuotes}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant">
            {slices.map((sl) => (
              <div
                key={sl.name}
                className="flex items-center justify-between gap-2 text-[12.5px]"
              >
                <span className="inline-flex items-center gap-2 text-on-surface font-medium">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: sl.color }}
                  />
                  {sl.name}
                  <span className="text-on-surface-variant tabular-nums">({sl.count})</span>
                </span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {formatINRCompact(sl.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5 py-2">
          {funnelStages.map((stage, idx) => (
            <div key={stage.label} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="font-semibold text-on-surface">{stage.label}</span>
                <span className="tabular-nums text-on-surface-variant">
                  <strong className="text-on-surface">{stage.value.toLocaleString('en-IN')}</strong>
                  {idx > 0 && ` · ${stage.pct}% of prev`}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className={`h-full rounded-full ${stage.color} transition-all duration-300`}
                  style={{ width: `${Math.max(stage.value > 0 ? 6 : 0, stage.pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function ZoneAnalyticsChart({ zoneRows }: { zoneRows: ZoneAnalyticsRow[] }) {
  const data = zoneRows.slice(0, 8).map((z) => ({
    name: z.zoneCode || z.zoneName.split(' ')[0],
    fullZone: z.zoneName,
    open: z.openSchools,
    closed: z.closedSchools,
    value: Math.round(z.quotesValue),
  }));

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-on-surface">
            Zone-Wise School Coverage
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            Open vs Closed institutions across assigned territories
          </p>
        </div>
        <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
      </div>

      {data.length === 0 ? (
        <div className="h-[230px] flex items-center justify-center text-[13px] text-on-surface-variant">
          No zone coverage data available.
        </div>
      ) : (
        <div className="h-[240px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E0E3E5" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#444651' }}
                axisLine={{ stroke: '#E0E3E5' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#444651' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={30}
              />
              <Tooltip
                cursor={{ fill: '#EFF0FF', opacity: 0.45 }}
                content={<CustomChartTooltip />}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
              <Bar
                dataKey="closed"
                name="Closed Leads"
                stackId="schools"
                fill="#059669"
                maxBarSize={36}
              />
              <Bar
                dataKey="open"
                name="Open Leads"
                stackId="schools"
                fill="#1E3A8A"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ActivityTrendChart({
  trend,
}: {
  trend: Array<{ date: string; label: string; visits: number; quotesNeeded: number; orders: number }>;
}) {
  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-on-surface">
            7-Day Field Visit Activity
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            Daily punch-ins and quotation requests logged
          </p>
        </div>
        <TrendingUp className="w-4 h-4 text-emerald-accent shrink-0" aria-hidden="true" />
      </div>

      <div className="h-[240px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="netsVisitsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="netsQuotesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E0E3E5" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#444651' }}
              axisLine={{ stroke: '#E0E3E5' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#444651' }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={28}
            />
            <Tooltip content={<CustomChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
            <Area
              type="monotone"
              dataKey="visits"
              name="Total Visits"
              stroke="#1E3A8A"
              strokeWidth={2}
              fill="url(#netsVisitsFill)"
            />
            <Area
              type="monotone"
              dataKey="quotesNeeded"
              name="Quotes Requested"
              stroke="#059669"
              strokeWidth={2}
              fill="url(#netsQuotesFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function FocusProductsAndGpsCard({
  focusProducts,
  gpsCompliancePct,
  totalGpsVerified,
  totalOutsideMeetings,
}: {
  focusProducts: FocusProductRow[];
  gpsCompliancePct: number;
  totalGpsVerified: number;
  totalOutsideMeetings: number;
}) {
  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-on-surface">
            Focus Products &amp; Field Compliance
          </h2>
          <p className="text-[12px] text-on-surface-variant">
            Most pitched products and GPS verification summary
          </p>
        </div>
        <PackageCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-emerald-container/60 border border-emerald-accent/20 p-2.5 flex flex-col">
          <span className="text-[11px] font-semibold text-on-emerald-container inline-flex items-center gap-1">
            <LocateFixed className="w-3 h-3" aria-hidden="true" />
            GPS Verified
          </span>
          <span className="font-display text-[20px] text-on-emerald-container leading-tight tabular-nums mt-0.5">
            {gpsCompliancePct}%
          </span>
        </div>
        <div className="rounded-lg bg-surface border border-outline-variant p-2.5 flex flex-col">
          <span className="text-[11px] font-semibold text-on-surface-variant">Verified Logs</span>
          <span className="font-display text-[20px] text-on-surface leading-tight tabular-nums mt-0.5">
            {totalGpsVerified}
          </span>
        </div>
        <div className="rounded-lg bg-warning-container/70 border border-warning/20 p-2.5 flex flex-col">
          <span className="text-[11px] font-semibold text-on-warning-container">Outside Meets</span>
          <span className="font-display text-[20px] text-on-warning-container leading-tight tabular-nums mt-0.5">
            {totalOutsideMeetings}
          </span>
        </div>
      </div>

      {focusProducts.length === 0 ? (
        <p className="text-[13px] text-on-surface-variant py-4 text-center">
          No product mentions recorded in this date range.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 pt-1 border-t border-outline-variant">
          {focusProducts.map((fp) => (
            <div key={fp.product} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="font-medium text-on-surface truncate">{fp.product}</span>
                <span className="text-on-surface-variant tabular-nums shrink-0">
                  <strong className="text-on-surface">{fp.count}</strong> visits ({fp.sharePct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-primary-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.max(8, fp.sharePct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
