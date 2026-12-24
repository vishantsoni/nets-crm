'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { computeQuotationTotals, formatDisplayDate, formatINR } from '@/lib/format';
import {
  ORDER_FULFILLMENT_STAGES,
  OrderFulfillmentStage,
  Quotation,
  QuotationStatus,
} from '@/lib/types';

function stageTextClass(stage?: OrderFulfillmentStage): string {
  switch (stage) {
    case 'Delivered':
      return 'text-on-emerald-container';
    case 'Dispatched':
    case 'Packed':
    case 'Processing':
      return 'text-primary';
    case 'Cancelled':
      return 'text-error';
    default:
      return 'text-on-emerald-container';
  }
}

export function QuotationsListView() {
  const {
    quotations,
    createQuotationFromContext,
    openQuotationEditor,
    openQuotationPreview,
    convertQuotationToOrder,
    updateOrderStage,
    moveQuotationToBin,
    restoreQuotationFromBin,
    permanentlyDeleteQuotation,
    can,
    isAdminAuth,
  } = useCrm();
  const canAddQuote = can('quotations', 'add');
  const canEditQuote = can('quotations', 'edit');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus | 'bin'>('all');
  const [confirmDelete, setConfirmDelete] = useState<Quotation | null>(null);

  const binCount = useMemo(
    () => quotations.filter((qt) => Boolean(qt.deletedAt)).length,
    [quotations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((qt) => {
      if (statusFilter === 'bin') {
        if (!isAdminAuth || !qt.deletedAt) return false;
      } else {
        if (qt.deletedAt) return false;
        if (statusFilter !== 'all' && qt.status !== statusFilter) return false;
      }
      if (!q) return true;
      return `${qt.quoteNo} ${qt.customerName} ${qt.preparedBy} ${qt.orderNo ?? ''} ${qt.orderStage ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [quotations, search, statusFilter, isAdminAuth]);

  const isBinView = statusFilter === 'bin' && isAdminAuth;

  const filterTabs: Array<{ id: 'all' | QuotationStatus | 'bin'; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'Draft', label: 'Draft' },
    { id: 'Sent', label: 'Sent' },
    { id: 'Order Confirmed', label: 'Orders' },
    ...(isAdminAuth ? [{ id: 'bin' as const, label: binCount > 0 ? `Bin (${binCount})` : 'Bin' }] : []),
  ];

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
            placeholder="Search quote no, institution, PO, or stage..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface placeholder:text-on-surface-variant text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {canAddQuote && !isBinView && (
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
              {isBinView ? 'Quotations & Orders Bin' : 'Quotations & Orders'}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant">
              {isBinView
                ? 'Restore moved records or permanently delete them from the database'
                : 'Manage GST quotations, order fulfillment stages (Confirmed → Packed → Dispatched → Delivered), and Bin'}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-surface-container-low rounded-lg overflow-x-auto no-scrollbar max-w-full self-start sm:self-auto">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? tab.id === 'bin'
                      ? 'bg-error text-on-error'
                      : 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          {/* Mobile Quotation / Order Cards */}
          <div className="md:hidden divide-y divide-outline-variant">
            {filtered.map((qt) => {
              const totals = computeQuotationTotals(qt.items, qt.otherCharges);
              const isOrder = qt.status === 'Order Confirmed';
              const activeStage: OrderFulfillmentStage = qt.orderStage ?? 'Confirmed';
              return (
                <div key={qt.id} className="p-4 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[12px] font-semibold text-primary tabular-nums">
                        {qt.quoteNo}
                        {qt.orderNo ? ` · ${qt.orderNo}` : ''}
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
                        isOrder
                          ? stageTextClass(activeStage)
                          : qt.status === 'Draft'
                            ? 'text-warning'
                            : 'text-primary'
                      }`}
                    >
                      {isOrder ? activeStage : qt.status}
                    </span>
                  </div>

                  {isOrder && isAdminAuth && !isBinView && (
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-on-surface-variant shrink-0">
                        Stage:
                      </label>
                      <select
                        aria-label={`Order stage for ${qt.orderNo || qt.quoteNo}`}
                        value={activeStage}
                        onChange={(e) =>
                          updateOrderStage(qt.id, e.target.value as OrderFulfillmentStage)
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold cursor-pointer focus:border-primary focus:outline-none"
                      >
                        {ORDER_FULFILLMENT_STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isBinView ? (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => restoreQuotationFromBin(qt.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-primary" />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(qt)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-error text-on-error text-[12px] font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Forever</span>
                      </button>
                    </div>
                  ) : (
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
                        onClick={() => openQuotationPreview(qt.id, isOrder ? 'order' : 'quotation')}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-[12px] font-semibold cursor-pointer"
                      >
                        {isOrder ? <FileCheck2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isOrder ? 'Order PDF' : 'Quote PDF'}</span>
                      </button>
                      {!isOrder && canEditQuote && (
                        <button
                          type="button"
                          onClick={() => convertQuotationToOrder(qt.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Order</span>
                        </button>
                      )}
                      {isAdminAuth && (
                        <button
                          type="button"
                          onClick={() => moveQuotationToBin(qt.id)}
                          aria-label={`Move ${qt.orderNo || qt.quoteNo} to Bin`}
                          className="w-9 h-8 inline-flex items-center justify-center rounded-lg border border-outline-variant text-error hover:bg-error-container cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-8 text-center text-[13px] text-on-surface-variant">
                {isBinView ? 'Bin is empty.' : 'No quotations match the selected filter.'}
              </div>
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                    Quotation / PO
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
                    Status / Fulfillment
                  </th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtered.map((qt) => {
                  const totals = computeQuotationTotals(qt.items, qt.otherCharges);
                  const isOrder = qt.status === 'Order Confirmed';
                  const activeStage: OrderFulfillmentStage = qt.orderStage ?? 'Confirmed';
                  return (
                    <tr key={qt.id} className="hover:bg-surface transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-mono text-[13px] font-semibold text-primary tabular-nums">
                            {qt.quoteNo}
                          </span>
                          {qt.orderNo && (
                            <span className="font-mono text-[11px] font-semibold text-on-emerald-container tabular-nums">
                              {qt.orderNo}
                            </span>
                          )}
                        </div>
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
                        {isOrder && isAdminAuth && !isBinView ? (
                          <select
                            aria-label={`Order fulfillment stage for ${qt.orderNo || qt.quoteNo}`}
                            value={activeStage}
                            onChange={(e) =>
                              updateOrderStage(qt.id, e.target.value as OrderFulfillmentStage)
                            }
                            className={`px-2.5 py-1 rounded-lg border border-outline-variant bg-surface text-[12px] font-semibold cursor-pointer focus:border-primary focus:outline-none ${stageTextClass(activeStage)}`}
                          >
                            {ORDER_FULFILLMENT_STAGES.map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`text-[12px] font-semibold ${
                              isOrder
                                ? stageTextClass(activeStage)
                                : qt.status === 'Draft'
                                  ? 'text-warning'
                                  : 'text-primary'
                            }`}
                          >
                            {isOrder ? activeStage : qt.status}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {isBinView ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => restoreQuotationFromBin(qt.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] font-semibold hover:bg-surface-container-low cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-primary" />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(qt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-error text-on-error text-[12px] font-semibold hover:opacity-95 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete Forever</span>
                            </button>
                          </div>
                        ) : (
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
                            {isOrder ? (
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
                            {isAdminAuth && (
                              <button
                                type="button"
                                onClick={() => moveQuotationToBin(qt.id)}
                                title="Move to Bin"
                                aria-label={`Move ${qt.orderNo || qt.quoteNo} to Bin`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-outline-variant text-error hover:bg-error-container cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-[13px] text-on-surface-variant">
                      {isBinView ? 'Bin is empty.' : 'No quotations match the selected filter.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Permanent Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="perm-delete-title"
            className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl p-6 flex flex-col gap-4"
          >
            <h3 id="perm-delete-title" className="font-headline text-[19px] text-on-surface">
              Permanently delete {confirmDelete.orderNo || confirmDelete.quoteNo}?
            </h3>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              This will permanently remove this record for{' '}
              <strong className="text-on-surface">
                {confirmDelete.customerName || 'Untitled Customer'}
              </strong>{' '}
              from the database. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  permanentlyDeleteQuotation(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-error text-[13px] font-semibold hover:opacity-95 cursor-pointer"
              >
                Yes, Delete Permanently
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
