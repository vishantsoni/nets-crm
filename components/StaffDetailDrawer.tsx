'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  BadgeCheck,
  CalendarClock,
  ExternalLink,
  FileText,
  LocateFixed,
  Mail,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import { StaffAnalyticsRow } from '@/lib/staff-analytics';
import { computeQuotationTotals, formatDisplayDate, formatINR, formatINRCompact } from '@/lib/format';
import { useCrm } from './CrmContext';

export function StaffDetailDrawer({
  row,
  onClose,
}: {
  row: StaffAnalyticsRow;
  onClose: () => void;
}) {
  const { institutions, openQuotationPreview, openQuotationEditor } = useCrm();
  const instMap = new Map(institutions.map((i) => [i.id, i]));

  const sortedVisits = [...row.memberVisits].sort((a, b) => b.date.localeCompare(a.date));
  const sortedQuotes = [...row.memberQuotes].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${row.member.name} analytics`}
    >
      <div className="fixed inset-0 bg-on-surface/40" onClick={onClose} />

      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 360, damping: 36 }}
        className="relative z-10 w-full max-w-xl bg-surface-container-lowest h-full border-l border-outline-variant shadow-xl flex flex-col"
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-outline-variant flex items-start justify-between gap-3 shrink-0 bg-surface-container-lowest">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-full bg-primary text-on-primary text-[14px] font-semibold flex items-center justify-center shrink-0">
              {row.member.initials}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[17px] font-semibold text-on-surface truncate">
                  {row.member.name}
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                    row.member.active
                      ? 'bg-emerald-container text-on-emerald-container'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {row.member.active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-[12px] text-on-surface-variant truncate">{row.member.role}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] text-on-surface-variant mt-1">
                {row.member.phone && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    {row.member.phone}
                  </span>
                )}
                {row.member.email && (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Mail className="w-3 h-3" aria-hidden="true" />
                    {row.member.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close staff analytics drawer"
            className="w-8 h-8 rounded-lg border border-outline-variant bg-surface inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {/* Assigned Zones */}
          <div className="rounded-xl bg-surface border border-outline-variant px-3.5 py-2.5 flex items-center gap-2 text-[12.5px]">
            <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span className="font-semibold text-on-surface shrink-0">Zones:</span>
            <span className="text-on-surface-variant truncate">{row.zoneNames}</span>
          </div>

          {/* Individual KPI Grid */}
          <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-outline-variant bg-surface p-3">
              <span className="text-[11px] font-semibold text-on-surface-variant">Visits Done</span>
              <p className="font-display text-[24px] text-on-surface leading-tight tabular-nums mt-0.5">
                {row.visitsCompleted}
              </p>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {row.totalAssigned} assigned
              </span>
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface p-3">
              <span className="text-[11px] font-semibold text-on-surface-variant">Quoted Value</span>
              <p className="font-display text-[22px] text-primary leading-tight tabular-nums mt-0.5">
                {formatINRCompact(row.totalQuotesVal)}
              </p>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {row.totalQuotesCount} quotes
              </span>
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface p-3">
              <span className="text-[11px] font-semibold text-on-surface-variant">Orders Closed</span>
              <p className="font-display text-[24px] text-on-emerald-container leading-tight tabular-nums mt-0.5">
                {row.ordersClosed}
              </p>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {row.winRatePct}% win rate
              </span>
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface p-3">
              <span className="text-[11px] font-semibold text-on-surface-variant">Lead Closure</span>
              <p className="font-display text-[24px] text-on-surface leading-tight tabular-nums mt-0.5">
                {row.closedPct}%
              </p>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {row.closedTotal} / {row.totalAssigned} closed
              </span>
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface p-3">
              <span className="text-[11px] font-semibold text-on-surface-variant inline-flex items-center gap-1">
                <LocateFixed className="w-3 h-3 text-emerald-accent" aria-hidden="true" />
                GPS Verified
              </span>
              <p className="font-display text-[24px] text-on-surface leading-tight tabular-nums mt-0.5">
                {row.gpsCompliancePct}%
              </p>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {row.outsideMeetingsCount} outside meets
              </span>
            </div>

            <div className="rounded-xl border border-warning/30 bg-warning-container/60 p-3">
              <span className="text-[11px] font-semibold text-on-warning-container inline-flex items-center gap-1">
                <CalendarClock className="w-3 h-3" aria-hidden="true" />
                Tomorrow
              </span>
              <p className="font-display text-[24px] text-on-warning-container leading-tight tabular-nums mt-0.5">
                {row.followupsTomorrow}
              </p>
              <span className="text-[11px] text-on-warning-container">follow-ups due</span>
            </div>
          </section>

          {/* Closure Bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[12px] tabular-nums">
              <span className="text-on-surface-variant">{row.openTotal} Open Leads</span>
              <span className="font-semibold text-on-emerald-container">
                {row.closedTotal} Closed ({row.closedPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-primary-container overflow-hidden">
              <div
                className="h-full bg-emerald-accent rounded-full"
                style={{ width: `${row.closedPct}%` }}
              />
            </div>
          </div>

          {/* Quotations */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-on-surface inline-flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
                Quotations ({sortedQuotes.length})
              </h3>
              <span className="text-[11.5px] text-on-surface-variant tabular-nums">
                Avg {formatINRCompact(row.avgQuoteVal)}
              </span>
            </div>

            {sortedQuotes.length === 0 ? (
              <p className="text-[12.5px] text-on-surface-variant rounded-xl border border-outline-variant p-4 text-center">
                No quotations in the selected date range.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {sortedQuotes.map((q) => {
                  const total = computeQuotationTotals(q.items, q.otherCharges).grandTotal;
                  const isOrder = q.status === 'Order Confirmed' || Boolean(q.orderNo);
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-outline-variant bg-surface p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[12px] font-semibold text-primary">
                            {q.quoteNo}
                          </span>
                          <span
                            className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${
                              isOrder
                                ? 'bg-emerald-container text-on-emerald-container'
                                : q.status === 'Sent'
                                  ? 'bg-primary-container text-on-primary-container'
                                  : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {isOrder ? q.orderNo ?? 'Confirmed' : q.status}
                          </span>
                        </div>
                        <p className="text-[13px] font-semibold text-on-surface truncate mt-0.5">
                          {q.customerName || 'Draft Quotation'}
                        </p>
                        <p className="text-[11.5px] text-on-surface-variant tabular-nums">
                          {formatDisplayDate(q.date)} · {formatINR(total)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            openQuotationEditor(q.id);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[11.5px] font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            openQuotationPreview(q.id, isOrder ? 'order' : 'quotation');
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold inline-flex items-center gap-1 hover:opacity-95 cursor-pointer ${
                            isOrder
                              ? 'bg-emerald-accent text-on-emerald'
                              : 'bg-primary text-on-primary'
                          }`}
                        >
                          {isOrder ? 'Order PDF' : 'PDF'}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Visits */}
          <section className="flex flex-col gap-2.5">
            <h3 className="text-[14px] font-semibold text-on-surface inline-flex items-center gap-1.5">
              <BadgeCheck className="w-4 h-4 text-emerald-accent" aria-hidden="true" />
              Recent Visit Logs ({sortedVisits.length})
            </h3>

            {sortedVisits.length === 0 ? (
              <p className="text-[12.5px] text-on-surface-variant rounded-xl border border-outline-variant p-4 text-center">
                No visits logged in the selected date range.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {sortedVisits.map((v) => {
                  const inst = instMap.get(v.institutionId);
                  return (
                    <div
                      key={v.id}
                      className="rounded-xl border border-outline-variant bg-surface p-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-on-surface truncate">
                            {inst?.name ?? 'Institution'}
                          </p>
                          <p className="text-[11.5px] text-on-surface-variant tabular-nums">
                            {v.visitCode} · {formatDisplayDate(v.date)} at {v.timeLabel}
                          </p>
                        </div>
                        <span
                          className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap ${
                            v.orderStatus === 'order_confirmed'
                              ? 'bg-emerald-container text-on-emerald-container'
                              : v.orderStatus === 'quotation_needed'
                                ? 'bg-primary-container text-on-primary-container'
                                : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {v.orderStatus === 'order_confirmed'
                            ? v.orderNo ?? 'Order'
                            : v.orderStatus === 'quotation_needed'
                              ? 'Quote Needed'
                              : 'Follow-Up'}
                        </span>
                      </div>
                      <p className="text-[12px] text-on-surface-variant line-clamp-2">
                        {v.discussion}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
                        {v.gpsVerified && (
                          <span className="inline-flex items-center gap-1 text-on-emerald-container font-semibold">
                            <LocateFixed className="w-3 h-3" aria-hidden="true" />
                            GPS Verified
                          </span>
                        )}
                        {v.isOutsideMeeting && (
                          <span className="font-semibold text-on-warning-container">
                            Outside Meeting
                          </span>
                        )}
                        {v.nextVisitDate && (
                          <span className="tabular-nums">
                            Next: {formatDisplayDate(v.nextVisitDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </motion.aside>
    </div>
  );
}
