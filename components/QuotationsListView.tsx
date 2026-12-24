'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { computeQuotationTotals, formatDisplayDate, formatINR } from '@/lib/format';
import { QuotationStatus } from '@/lib/types';

export function QuotationsListView() {
  const {
    quotations,
    createQuotationFromContext,
    openQuotationEditor,
    openQuotationPreview,
    convertQuotationToOrder,
    can,
  } = useCrm();
  const canAddQuote = can('quotations', 'add');
  const canEditQuote = can('quotations', 'edit');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((qt) => {
      if (statusFilter !== 'all' && qt.status !== statusFilter) return false;
      if (!q) return true;
      return `${qt.quoteNo} ${qt.customerName} ${qt.preparedBy} ${qt.orderNo ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [quotations, search, statusFilter]);

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        <div className="relative flex-1 min-w-[160px] max-w-md">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quote no, institution, or PO..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface placeholder:text-on-surface-variant text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {canAddQuote && (
            <button
              type="button"
              onClick={() => createQuotationFromContext({})}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New Quote</span>
            </button>
          )}

          <div className="hidden sm:flex w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold items-center justify-center shrink-0">
            AK
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6 pb-16 flex flex-col gap-4 sm:gap-6 flex-1 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-headline text-[22px] sm:text-[24px] leading-7 sm:leading-8 text-on-surface">
              Quotations &amp; Orders
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant">
              Manage NETS/Q series GST quotations, A4 print previews, and confirmed purchase orders
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-surface-container-low rounded-lg overflow-x-auto no-scrollbar max-w-full self-start sm:self-auto">
            {(['all', 'Draft', 'Sent', 'Order Confirmed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          {/* Mobile Quotation Cards */}
          <div className="md:hidden divide-y divide-outline-variant">
            {filtered.map((qt) => {
              const totals = computeQuotationTotals(qt.items, qt.otherCharges);
              return (
                <div key={qt.id} className="p-4 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[12px] font-semibold text-primary tabular-nums">
                        {qt.quoteNo}
                      </span>
                      <p className="text-[14px] font-semibold text-on-surface leading-snug">
                        {qt.customerName || 'Untitled Customer'}
                      </p>
                      <p className="text-[12px] text-on-surface-variant tabular-nums">
                        {formatDisplayDate(qt.date)} · {formatINR(totals.grandTotal)}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        qt.status === 'Order Confirmed'
                          ? 'text-on-emerald-container'
                          : qt.status === 'Draft'
                            ? 'text-warning'
                            : 'text-primary'
                      }`}
                    >
                      {qt.status}
                      {qt.orderNo ? ` · ${qt.orderNo}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {canEditQuote && (
                      <button
                        type="button"
                        onClick={() => openQuotationEditor(qt.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openQuotationPreview(qt.id, 'quotation')}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-[12px] font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Quote PDF</span>
                    </button>
                    {qt.status === 'Order Confirmed' ? (
                      <button
                        type="button"
                        onClick={() => openQuotationPreview(qt.id, 'order')}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>Order PDF</span>
                      </button>
                    ) : canEditQuote ? (
                      <button
                        type="button"
                        onClick={() => convertQuotationToOrder(qt.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Order</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-8 text-center text-[13px] text-on-surface-variant">
                No quotations match the selected filter.
              </div>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                    Quotation No
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                    Customer / Institution
                  </th>
                  <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant">
                    Date
                  </th>
                  <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                    Grand Total
                  </th>
                  <th className="px-3 py-3 text-[12px] font-semibold text-on-surface-variant">
                    Status / Order No
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtered.map((qt) => {
                  const totals = computeQuotationTotals(qt.items, qt.otherCharges);
                  return (
                    <tr key={qt.id} className="hover:bg-surface transition-colors">
                      <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-primary tabular-nums whitespace-nowrap">
                        {qt.quoteNo}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="text-[14px] font-semibold text-on-surface">
                            {qt.customerName || 'Untitled Customer'}
                          </span>
                          <span className="text-[12px] text-on-surface-variant">
                            {qt.preparedBy}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                        {formatDisplayDate(qt.date)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-semibold text-[14px] text-on-surface tabular-nums whitespace-nowrap">
                        {formatINR(totals.grandTotal)}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-[12px] font-semibold ${
                            qt.status === 'Order Confirmed'
                              ? 'text-on-emerald-container'
                              : qt.status === 'Draft'
                                ? 'text-warning'
                                : 'text-primary'
                          }`}
                        >
                          {qt.status}
                          {qt.orderNo ? ` · ${qt.orderNo}` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEditQuote && (
                            <button
                              type="button"
                              onClick={() => openQuotationEditor(qt.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] font-semibold hover:bg-surface-container-low cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openQuotationPreview(qt.id, 'quotation')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-[12px] font-semibold hover:bg-primary hover:text-on-primary cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Quote PDF</span>
                          </button>
                          {qt.status === 'Order Confirmed' ? (
                            <button
                              type="button"
                              onClick={() => openQuotationPreview(qt.id, 'order')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold hover:opacity-95 cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              <span>Order PDF</span>
                            </button>
                          ) : canEditQuote ? (
                            <button
                              type="button"
                              onClick={() => convertQuotationToOrder(qt.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold hover:opacity-95 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Order</span>
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-[13px] text-on-surface-variant">
                      No quotations match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
