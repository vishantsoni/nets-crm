'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  PackageCheck,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  computeQuotationTotals,
  formatDisplayDate,
  formatINR,
  formatINRCompact,
} from '@/lib/format';
import {
  Institution,
  LocationZone,
  ORDER_FULFILLMENT_STAGES,
  OrderFulfillmentStage,
  Quotation,
  StaffMember,
} from '@/lib/types';

interface OrderAnalyticsSectionProps {
  quotations: Quotation[];
  instMap: Map<string, Institution>;
  locMap: Map<string, LocationZone>;
  staffMap: Map<string, StaffMember>;
  dateRange: 'today' | '7d' | 'month' | 'all';
  todayISO: string;
  weekAgoISO: string;
  monthAgoISO: string;
  locationFilter: string;
  staffFilter: string;
  searchQuery: string;
  isAdminAuth: boolean;
  onUpdateStage: (quotationId: string, stage: OrderFulfillmentStage) => void;
  onViewOrder: (quotationId: string) => void;
  onViewAllOrders: () => void;
}

const STAGE_META: Record<
  OrderFulfillmentStage,
  { barClass: string; textClass: string; label: string }
> = {
  Confirmed: {
    barClass: 'bg-primary',
    textClass: 'text-primary',
    label: 'Confirmed',
  },
  Processing: {
    barClass: 'bg-amber-500',
    textClass: 'text-warning',
    label: 'Processing',
  },
  Packed: {
    barClass: 'bg-sky-500',
    textClass: 'text-primary',
    label: 'Packed',
  },
  Dispatched: {
    barClass: 'bg-indigo-500',
    textClass: 'text-primary',
    label: 'Dispatched',
  },
  Delivered: {
    barClass: 'bg-emerald-accent',
    textClass: 'text-on-emerald-container',
    label: 'Delivered',
  },
  Cancelled: {
    barClass: 'bg-error',
    textClass: 'text-error',
    label: 'Cancelled',
  },
};

function getOrderDate(q: Quotation): string {
  return (q.orderConfirmedAt || q.date || '').slice(0, 10);
}

function getOrderStage(q: Quotation): OrderFulfillmentStage {
  return q.orderStage ?? 'Confirmed';
}

export function OrderAnalyticsSection({
  quotations,
  instMap,
  locMap,
  staffMap,
  dateRange,
  todayISO,
  weekAgoISO,
  monthAgoISO,
  locationFilter,
  staffFilter,
  searchQuery,
  isAdminAuth,
  onUpdateStage,
  onViewOrder,
  onViewAllOrders,
}: OrderAnalyticsSectionProps) {
  const [stageFilter, setStageFilter] = useState<'all' | 'pending' | OrderFulfillmentStage>('all');

  // Filter confirmed, non-binned orders using the dashboard's active filters
  const filteredOrders = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return quotations
      .filter((qt) => {
        if (qt.deletedAt) return false;
        if (qt.status !== 'Order Confirmed' && !qt.orderNo) return false;

        const orderDate = getOrderDate(qt);
        if (dateRange === 'today' && orderDate !== todayISO) return false;
        if (dateRange === '7d' && orderDate < weekAgoISO) return false;
        if (dateRange === 'month' && orderDate < monthAgoISO) return false;

        const inst = qt.institutionId ? instMap.get(qt.institutionId) : undefined;
        if (locationFilter !== 'all' && inst?.locationId !== locationFilter) return false;
        if (staffFilter !== 'all' && qt.preparedByStaffId !== staffFilter) return false;

        if (qLower) {
          const locName = inst ? (locMap.get(inst.locationId)?.name ?? '') : '';
          const staffName = qt.preparedByStaffId
            ? (staffMap.get(qt.preparedByStaffId)?.name ?? '')
            : qt.preparedBy;
          const hay = `${qt.orderNo ?? ''} ${qt.quoteNo} ${qt.customerName} ${locName} ${staffName} ${getOrderStage(qt)}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateCmp = getOrderDate(b).localeCompare(getOrderDate(a));
        if (dateCmp !== 0) return dateCmp;
        const updCmp = (b.orderStageUpdatedAt ?? '').localeCompare(a.orderStageUpdatedAt ?? '');
        if (updCmp !== 0) return updCmp;
        return b.id.localeCompare(a.id);
      });
  }, [
    quotations,
    dateRange,
    todayISO,
    weekAgoISO,
    monthAgoISO,
    locationFilter,
    staffFilter,
    searchQuery,
    instMap,
    locMap,
    staffMap,
  ]);

  const analytics = useMemo(() => {
    const stageCounts: Record<OrderFulfillmentStage, number> = {
      Confirmed: 0,
      Processing: 0,
      Packed: 0,
      Dispatched: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    const stageValues: Record<OrderFulfillmentStage, number> = {
      Confirmed: 0,
      Processing: 0,
      Packed: 0,
      Dispatched: 0,
      Delivered: 0,
      Cancelled: 0,
    };

    let pendingDeliveryCount = 0;
    let pendingDeliveryValue = 0;
    let readyOrDispatchedCount = 0;
    let readyOrDispatchedValue = 0;
    let newLast7DaysCount = 0;
    let newLast7DaysValue = 0;

    for (const o of filteredOrders) {
      const stage = getOrderStage(o);
      const val = computeQuotationTotals(o.items, o.otherCharges).grandTotal;
      stageCounts[stage] += 1;
      stageValues[stage] += val;

      if (stage !== 'Delivered' && stage !== 'Cancelled') {
        pendingDeliveryCount += 1;
        pendingDeliveryValue += val;
      }
      if (stage === 'Packed' || stage === 'Dispatched') {
        readyOrDispatchedCount += 1;
        readyOrDispatchedValue += val;
      }
      const orderDate = getOrderDate(o);
      if (stage !== 'Cancelled' && orderDate >= weekAgoISO) {
        newLast7DaysCount += 1;
        newLast7DaysValue += val;
      }
    }

    const activeTotal = filteredOrders.length - stageCounts.Cancelled;
    const deliveryRate =
      activeTotal > 0 ? Math.round((stageCounts.Delivered / activeTotal) * 100) : 0;

    return {
      totalOrders: filteredOrders.length,
      activeTotal,
      stageCounts,
      stageValues,
      pendingDeliveryCount,
      pendingDeliveryValue,
      readyOrDispatchedCount,
      readyOrDispatchedValue,
      deliveredCount: stageCounts.Delivered,
      deliveredValue: stageValues.Delivered,
      cancelledCount: stageCounts.Cancelled,
      newLast7DaysCount,
      newLast7DaysValue,
      deliveryRate,
    };
  }, [filteredOrders, weekAgoISO]);

  const displayedOrders = useMemo(() => {
    const list = filteredOrders.filter((o) => {
      const stage = getOrderStage(o);
      if (stageFilter === 'all') return true;
      if (stageFilter === 'pending') return stage !== 'Delivered' && stage !== 'Cancelled';
      return stage === stageFilter;
    });
    return list.slice(0, 6);
  }, [filteredOrders, stageFilter]);

  const toggleStageFilter = (target: 'pending' | OrderFulfillmentStage) => {
    setStageFilter((prev) => (prev === target ? 'all' : target));
  };

  return (
    <section
      aria-label="Order Fulfillment Analytics and Recent Orders"
      className="flex flex-col gap-4"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-headline text-[19px] sm:text-[20px] leading-7 tracking-tight text-on-surface">
            Order Fulfillment Analytics
          </h2>
          <p className="text-[13px] text-on-surface-variant">
            Pending deliveries, dispatch pipeline, and latest confirmed orders
          </p>
        </div>
        <button
          type="button"
          onClick={onViewAllOrders}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline cursor-pointer whitespace-nowrap"
        >
          <span>Manage All Orders</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* 4 Order KPI Tiles */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        <button
          type="button"
          onClick={() => toggleStageFilter('pending')}
          className={`text-left bg-surface-container-lowest border rounded-xl p-4 flex flex-col justify-between gap-2.5 transition-colors cursor-pointer ${
            stageFilter === 'pending'
              ? 'border-primary ring-1 ring-primary'
              : 'border-outline-variant hover:border-primary/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-on-surface-variant">
              Pending Delivery
            </span>
            <span className="w-8 h-8 rounded-lg bg-warning-container text-warning inline-flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[26px] sm:text-[32px] leading-tight text-on-surface tabular-nums">
              {analytics.pendingDeliveryCount}
            </span>
            <span className="text-[12px] font-semibold text-warning tabular-nums">
              {formatINRCompact(analytics.pendingDeliveryValue)}
            </span>
          </div>
          <span className="text-[12px] text-on-surface-variant">
            Confirmed to Dispatched
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleStageFilter('Dispatched')}
          className={`text-left bg-surface-container-lowest border rounded-xl p-4 flex flex-col justify-between gap-2.5 transition-colors cursor-pointer ${
            stageFilter === 'Dispatched'
              ? 'border-primary ring-1 ring-primary'
              : 'border-outline-variant hover:border-primary/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-on-surface-variant">
              Packed / Dispatched
            </span>
            <span className="w-8 h-8 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[26px] sm:text-[32px] leading-tight text-on-surface tabular-nums">
              {analytics.readyOrDispatchedCount}
            </span>
            <span className="text-[12px] font-semibold text-primary tabular-nums">
              {formatINRCompact(analytics.readyOrDispatchedValue)}
            </span>
          </div>
          <span className="text-[12px] text-on-surface-variant tabular-nums">
            {analytics.stageCounts.Packed} packed · {analytics.stageCounts.Dispatched} in transit
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleStageFilter('Delivered')}
          className={`text-left bg-surface-container-lowest border rounded-xl p-4 flex flex-col justify-between gap-2.5 transition-colors cursor-pointer ${
            stageFilter === 'Delivered'
              ? 'border-primary ring-1 ring-primary'
              : 'border-outline-variant hover:border-primary/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-on-surface-variant">
              Delivered
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-container text-on-emerald-container inline-flex items-center justify-center shrink-0">
              <PackageCheck className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[26px] sm:text-[32px] leading-tight text-on-surface tabular-nums">
              {analytics.deliveredCount}
            </span>
            <span className="text-[12px] font-semibold text-on-emerald-container tabular-nums">
              {formatINRCompact(analytics.deliveredValue)}
            </span>
          </div>
          <span className="text-[12px] text-on-surface-variant tabular-nums">
            {analytics.deliveryRate}% fulfillment rate
          </span>
        </button>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-on-surface-variant">
              New Orders (7 Days)
            </span>
            <span className="w-8 h-8 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[26px] sm:text-[32px] leading-tight text-on-surface tabular-nums">
              {analytics.newLast7DaysCount}
            </span>
            <span className="text-[12px] font-semibold text-primary tabular-nums">
              {formatINRCompact(analytics.newLast7DaysValue)}
            </span>
          </div>
          <span className="text-[12px] text-on-surface-variant tabular-nums flex items-center gap-1">
            {analytics.cancelledCount > 0 ? (
              <>
                <XCircle className="w-3.5 h-3.5 text-error shrink-0" aria-hidden="true" />
                <span>{analytics.cancelledCount} cancelled</span>
              </>
            ) : (
              <span>0 cancelled</span>
            )}
          </span>
        </div>
      </div>

      {/* Split Panel: Stage Breakdown (5 Cols) | Recent / New Orders (7 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Stage Breakdown */}
        <article className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-on-surface">Order Stage Breakdown</h3>
              <p className="text-[12px] text-on-surface-variant">
                Click a stage to filter recent orders
              </p>
            </div>
            {stageFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className="text-[12px] font-semibold text-primary hover:underline cursor-pointer whitespace-nowrap"
              >
                Show All
              </button>
            )}
          </header>

          <div className="p-5 flex flex-col gap-3.5">
            {ORDER_FULFILLMENT_STAGES.map((stage) => {
              const count = analytics.stageCounts[stage];
              const value = analytics.stageValues[stage];
              const pct =
                analytics.totalOrders > 0
                  ? Math.round((count / analytics.totalOrders) * 100)
                  : 0;
              const isSelected = stageFilter === stage;
              const meta = STAGE_META[stage];

              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => toggleStageFilter(stage)}
                  className={`w-full text-left flex flex-col gap-1.5 rounded-lg p-2 -mx-2 transition-colors cursor-pointer ${
                    isSelected ? 'bg-primary-container/40' : 'hover:bg-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                    <span className="text-on-surface-variant tabular-nums">
                      <strong className="text-on-surface font-semibold">{count}</strong>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{formatINRCompact(value)}</span>
                      <span className="ml-1.5 text-[11px]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${count > 0 ? Math.max(pct, 4) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}

            <div className="pt-3 mt-1 border-t border-outline-variant flex items-center justify-between text-[12px] text-on-surface-variant tabular-nums">
              <span>Total Active Orders (excl. Cancelled)</span>
              <span className="font-semibold text-on-surface">{analytics.activeTotal}</span>
            </div>
          </div>
        </article>

        {/* Recent / New Orders */}
        <article className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col">
          <header className="px-5 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-on-surface">
                {stageFilter === 'all'
                  ? 'Recent / New Orders'
                  : stageFilter === 'pending'
                    ? 'Pending Delivery Orders'
                    : `${stageFilter} Orders`}
              </h3>
              <p className="text-[12px] text-on-surface-variant">
                Latest confirmed purchase orders across selected filters
              </p>
            </div>
            <span className="text-[12px] font-medium text-on-surface-variant tabular-nums">
              Showing {displayedOrders.length} of{' '}
              {stageFilter === 'all'
                ? filteredOrders.length
                : stageFilter === 'pending'
                  ? analytics.pendingDeliveryCount
                  : analytics.stageCounts[stageFilter]}
            </span>
          </header>

          {displayedOrders.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-on-surface-variant">
              {filteredOrders.length === 0
                ? 'No confirmed orders found for the current filters.'
                : 'No orders currently in this stage.'}
            </div>
          ) : (
            <div className="divide-y divide-outline-variant">
              {displayedOrders.map((order) => {
                const totals = computeQuotationTotals(order.items, order.otherCharges);
                const stage = getOrderStage(order);
                const meta = STAGE_META[stage];
                const orderDate = getOrderDate(order);
                const isNew = orderDate >= weekAgoISO && stage !== 'Cancelled';
                const inst = order.institutionId ? instMap.get(order.institutionId) : undefined;
                const loc = inst ? locMap.get(inst.locationId) : undefined;
                const repName = order.preparedByStaffId
                  ? (staffMap.get(order.preparedByStaffId)?.name ?? order.preparedBy)
                  : order.preparedBy;

                return (
                  <div
                    key={order.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface transition-colors"
                  >
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-[12px] font-semibold text-primary tabular-nums">
                          {order.orderNo || order.quoteNo}
                        </span>
                        {isNew && (
                          <span className="text-[11px] font-semibold text-on-emerald-container">
                            NEW
                          </span>
                        )}
                        <span className="text-[12px] text-on-surface-variant tabular-nums">
                          {orderDate ? formatDisplayDate(orderDate) : '—'}
                        </span>
                      </div>
                      <p className="text-[14px] font-semibold text-on-surface truncate">
                        {order.customerName}
                      </p>
                      <p className="text-[12px] text-on-surface-variant truncate">
                        {repName || '—'}
                        {loc?.name ? ` · ${loc.name}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <span className="text-[14px] font-semibold text-on-surface tabular-nums">
                        {formatINR(totals.grandTotal)}
                      </span>

                      {isAdminAuth ? (
                        <select
                          aria-label={`Stage for order ${order.orderNo || order.quoteNo}`}
                          value={stage}
                          onChange={(e) =>
                            onUpdateStage(order.id, e.target.value as OrderFulfillmentStage)
                          }
                          className={`px-2 py-1 rounded-md border border-outline-variant bg-surface text-[12px] font-semibold cursor-pointer focus:border-primary focus:outline-none ${meta.textClass}`}
                        >
                          {ORDER_FULFILLMENT_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`text-[12px] font-semibold ${meta.textClass}`}>
                          {stage}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onViewOrder(order.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-lowest text-primary text-[12px] font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filteredOrders.length > 6 && (
            <footer className="px-5 py-3 border-t border-outline-variant bg-surface flex items-center justify-between">
              <span className="text-[12px] text-on-surface-variant tabular-nums">
                {filteredOrders.length} total matching orders
              </span>
              <button
                type="button"
                onClick={onViewAllOrders}
                className="text-[13px] font-semibold text-primary hover:underline cursor-pointer"
              >
                View All Orders
              </button>
            </footer>
          )}
        </article>
      </div>
    </section>
  );
}
