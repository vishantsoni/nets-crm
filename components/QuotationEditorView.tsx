'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { useAuth } from './AuthContext';
import { computeQuotationTotals, formatINR, getInitials } from '@/lib/format';
import { Quotation, QuotationLineItem } from '@/lib/types';

export function QuotationEditorView() {
  const { quotations, activeQuotationId } = useCrm();

  const source = useMemo(
    () => quotations.find((q) => q.id === activeQuotationId) ?? quotations[0],
    [quotations, activeQuotationId]
  );

  if (!source) {
    return (
      <div className="p-8 text-center">
        <p className="text-[14px] text-on-surface-variant">No quotation selected.</p>
      </div>
    );
  }

  return <QuotationEditorForm key={`${source.id}-${source.status}-${source.orderNo ?? ''}`} source={source} />;
}

function QuotationEditorForm({ source }: { source: Quotation }) {
  const { user } = useAuth();
  const {
    appMode,
    institutions,
    setAdminView,
    setStaffView,
    setStaffTab,
    saveQuotation,
    convertQuotationToOrder,
    openQuotationPreview,
  } = useCrm();

  const [draft, setDraft] = useState<Quotation>(source);

  const totals = computeQuotationTotals(draft.items, draft.otherCharges);

  const updateField = <K extends keyof Quotation>(key: K, value: Quotation[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSelectInstitution = (instId: string) => {
    const inst = institutions.find((i) => i.id === instId);
    if (!inst) return;
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            institutionId: inst.id,
            customerName: `The Principal, ${inst.name}`,
            customerGstin: inst.gstin || '',
            customerAddress: inst.address,
            customerPhone: inst.phone,
            customerState: inst.state || 'Uttar Pradesh (Code: 09)',
          }
        : prev
    );
  };

  const updateItem = (itemId: string, patch: Partial<QuotationLineItem>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
          }
        : prev
    );
  };

  const addRow = () => {
    const newItem: QuotationLineItem = {
      id: `li-${Date.now()}`,
      description: '',
      hsn: '49011010',
      qty: 50,
      unit: 'Pcs',
      rate: 100,
      gstPercent: 12,
    };
    setDraft((prev) => (prev ? { ...prev, items: [...prev.items, newItem] } : prev));
  };

  const removeRow = (itemId: string) => {
    setDraft((prev) => {
      if (!prev || prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((it) => it.id !== itemId) };
    });
  };

  const handleSave = (statusOverride?: Quotation['status']) => {
    const nextQuote: Quotation = statusOverride ? { ...draft, status: statusOverride } : draft;
    saveQuotation(nextQuote);
    setDraft(nextQuote);
  };

  const handleConvertOrder = () => {
    saveQuotation(draft);
    const po = convertQuotationToOrder(draft.id);
    if (po) {
      setDraft((prev) =>
        prev ? { ...prev, status: 'Order Confirmed', orderNo: po } : prev
      );
      openQuotationPreview(draft.id, 'order');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Top Bar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-2.5 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (appMode === 'staff' || user?.role === 'staff') {
                setStaffTab('quotes');
                setStaffView('home');
              } else {
                setAdminView('quotations');
              }
            }}
            aria-label="Back to Quotations list"
            className="w-8 h-8 rounded-lg border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <FileText className="w-5 h-5 text-primary shrink-0 hidden sm:block" />
          <h1 className="text-[14px] sm:text-[16px] font-semibold text-on-surface truncate">
            Edit Quotation
          </h1>
          <span className="font-mono text-[11px] sm:text-[12px] font-semibold px-2 py-0.5 sm:py-1 rounded bg-primary-container text-on-primary-container tabular-nums shrink-0">
            {draft.quoteNo}
          </span>
          <span className="hidden md:inline text-[12px] font-semibold text-warning shrink-0">
            · {draft.status}
            {draft.orderNo ? ` (${draft.orderNo})` : ''}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-[12px] text-on-surface-variant">
            {draft.reference}
          </span>
          <div className="w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center shrink-0">
            {getInitials(user?.name || 'Admin')}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 p-4 sm:p-6 pb-36 sm:pb-28 flex flex-col gap-4">
        {/* Top Metadata & Customer Info */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Metadata */}
          <section className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
              <h2 className="text-[14px] font-semibold text-on-surface">Quotation Details</h2>
              <span className="text-[12px] font-semibold text-primary">FY 2026–27</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Quotation No
                </label>
                <input
                  type="text"
                  value={draft.quoteNo}
                  readOnly
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-low text-on-surface font-mono text-[12px] tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">Date</label>
                <input
                  type="date"
                  value={draft.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Valid Until
                </label>
                <input
                  type="date"
                  value={draft.validUntil}
                  onChange={(e) => updateField('validUntil', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Reference / PO
                </label>
                <input
                  type="text"
                  value={draft.reference}
                  onChange={(e) => updateField('reference', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-on-surface-variant">
                Prepared By
              </label>
              <input
                type="text"
                value={draft.preparedBy}
                onChange={(e) => updateField('preparedBy', e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] focus:border-primary focus:outline-none"
              />
            </div>
          </section>

          {/* Customer Info */}
          <section className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant">
              <h2 className="text-[14px] font-semibold text-on-surface">
                Customer / Institution Details
              </h2>
              <select
                aria-label="Auto-fill from institution"
                value={draft.institutionId || ''}
                onChange={(e) => handleSelectInstitution(e.target.value)}
                className="text-[12px] font-semibold text-primary bg-primary-container border border-outline-variant rounded-lg px-2.5 py-1 cursor-pointer focus:outline-none"
              >
                <option value="">Auto-fill from School...</option>
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Customer / Institution
                </label>
                <input
                  type="text"
                  value={draft.customerName}
                  onChange={(e) => updateField('customerName', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] font-semibold focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Customer GSTIN
                </label>
                <input
                  type="text"
                  value={draft.customerGstin}
                  onChange={(e) => updateField('customerGstin', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest font-mono text-[12px] uppercase tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-on-surface-variant">
                Billing &amp; Delivery Address
              </label>
              <input
                type="text"
                value={draft.customerAddress}
                onChange={(e) => updateField('customerAddress', e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] focus:border-primary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">Phone</label>
                <input
                  type="tel"
                  value={draft.customerPhone}
                  onChange={(e) => updateField('customerPhone', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] tabular-nums focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  State &amp; Place of Supply
                </label>
                <input
                  type="text"
                  value={draft.customerState}
                  onChange={(e) => updateField('customerState', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Dynamic Line-Items Table */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-on-surface">Line Items</h2>
              <p className="text-[12px] text-on-surface-variant">
                Edit quantities, rates, or GST % to recalculate totals automatically
              </p>
            </div>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary bg-primary-container text-on-primary-container text-[13px] font-semibold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Row</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface border-b border-outline-variant">
                  <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant min-w-[220px]">
                    Description
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant w-28">
                    HSN
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant w-20 text-right">
                    Qty
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant w-24">
                    Unit
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant w-24 text-right">
                    Rate (₹)
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant text-right">
                    Taxable
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant w-20 text-right">
                    GST %
                  </th>
                  <th className="px-2 py-2.5 text-[12px] font-semibold text-on-surface-variant text-right">
                    Tax
                  </th>
                  <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant text-right">
                    Total
                  </th>
                  <th className="px-2 py-2.5 w-10" aria-label="Remove row" />
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {draft.items.map((item) => {
                  const taxable = (Number(item.qty) || 0) * (Number(item.rate) || 0);
                  const tax = taxable * ((Number(item.gstPercent) || 0) / 100);
                  const lineTotal = taxable + tax;
                  return (
                    <tr key={item.id}>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder="Item description..."
                          className="w-full px-2 py-1.5 rounded-md border border-outline-variant text-[13px] focus:border-primary focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <input
                          type="text"
                          value={item.hsn}
                          onChange={(e) => updateItem(item.id, { hsn: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-md border border-outline-variant font-mono text-[12px] tabular-nums focus:border-primary focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) => updateItem(item.id, { qty: Number(e.target.value) })}
                          className="w-full px-2 py-1.5 rounded-md border border-outline-variant text-[13px] text-right tabular-nums focus:border-primary focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          value={item.unit}
                          onChange={(e) =>
                            updateItem(item.id, {
                              unit: e.target.value as QuotationLineItem['unit'],
                            })
                          }
                          className="w-full px-1.5 py-1.5 rounded-md border border-outline-variant text-[13px] focus:border-primary focus:outline-none"
                        >
                          <option value="Nos">Nos</option>
                          <option value="Pcs">Pcs</option>
                          <option value="Sets">Sets</option>
                          <option value="Packs">Packs</option>
                        </select>
                      </td>
                      <td className="px-2 py-2.5">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.rate}
                          onChange={(e) => updateItem(item.id, { rate: Number(e.target.value) })}
                          className="w-full px-2 py-1.5 rounded-md border border-outline-variant text-[13px] text-right tabular-nums focus:border-primary focus:outline-none"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-[13px] text-right tabular-nums whitespace-nowrap text-on-surface">
                        {formatINR(taxable)}
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          value={item.gstPercent}
                          onChange={(e) =>
                            updateItem(item.id, {
                              gstPercent: Number(e.target.value) as QuotationLineItem['gstPercent'],
                            })
                          }
                          className="w-full px-1.5 py-1.5 rounded-md border border-outline-variant text-[13px] tabular-nums focus:border-primary focus:outline-none"
                        >
                          <option value={0}>0%</option>
                          <option value={5}>5%</option>
                          <option value={12}>12%</option>
                          <option value={18}>18%</option>
                        </select>
                      </td>
                      <td className="px-2 py-2.5 text-[13px] text-right tabular-nums whitespace-nowrap text-on-surface-variant">
                        {formatINR(tax)}
                      </td>
                      <td className="px-3 py-2.5 text-[13px] font-semibold text-right tabular-nums whitespace-nowrap text-on-surface">
                        {formatINR(lineTotal)}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(item.id)}
                          disabled={draft.items.length <= 1}
                          aria-label="Remove line item"
                          className="p-1.5 rounded text-on-surface-variant hover:text-error disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bottom Split: Party-Wise Terms + Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Party-Wise Terms */}
          <section className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant">
              <div>
                <h2 className="text-[16px] font-semibold text-on-surface">Party-Wise Terms</h2>
                <p className="text-[12px] text-on-surface-variant">
                  Pre-filled from Company Defaults; edit for this customer if needed
                </p>
              </div>
              <span className="text-[12px] font-semibold text-primary">Editable Override</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Dispatch Time
                </label>
                <input
                  type="text"
                  value={draft.dispatchTime}
                  onChange={(e) => updateField('dispatchTime', e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-outline-variant text-[13px] focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-on-surface-variant">
                  Payment Terms
                </label>
                <input
                  type="text"
                  value={draft.paymentTerms}
                  onChange={(e) => updateField('paymentTerms', e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-outline-variant text-[13px] focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-on-surface-variant">
                Terms &amp; Conditions
              </label>
              <textarea
                rows={3}
                value={draft.termsConditions}
                onChange={(e) => updateField('termsConditions', e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-outline-variant text-[13px] focus:border-primary focus:outline-none"
              />
            </div>
          </section>

          {/* Summary */}
          <section className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold text-on-surface pb-2 border-b border-outline-variant">
              Summary
            </h2>

            <div className="flex items-center justify-between text-[14px]">
              <span className="text-on-surface-variant">Taxable Amount</span>
              <span className="font-semibold tabular-nums text-on-surface">
                {formatINR(totals.taxableTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[14px]">
              <span className="text-on-surface-variant">GST Total</span>
              <span className="font-semibold tabular-nums text-on-surface">
                {formatINR(totals.gstTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[14px] gap-3">
              <label htmlFor="other-charges" className="text-on-surface-variant">
                Other Charges (Freight / Packing)
              </label>
              <input
                id="other-charges"
                type="number"
                min={0}
                value={draft.otherCharges}
                onChange={(e) => updateField('otherCharges', Number(e.target.value))}
                className="w-28 px-2.5 py-1.5 rounded-lg border border-outline-variant text-[13px] text-right tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="pt-3 border-t border-outline-variant flex items-center justify-between">
              <span className="text-[16px] font-semibold text-on-surface">Grand Total</span>
              <span className="font-headline text-[24px] text-primary tabular-nums">
                {formatINR(totals.grandTotal)}
              </span>
            </div>

            <div className="rounded-lg bg-surface border border-outline-variant p-3 flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Amount in Words
              </span>
              <p className="text-[13px] font-medium text-on-surface leading-snug">
                {totals.amountInWords}
              </p>
            </div>
          </section>
        </div>
      </main>

      {/* Sticky Bottom Action Bar */}
      <footer className="sticky bottom-0 z-20 bg-surface-container-lowest border-t border-outline-variant px-4 sm:px-6 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <span className="hidden md:inline text-[12px] text-on-surface-variant">
          Bank note &amp; NETS GSTIN embedded automatically on PDF
        </span>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => handleSave('Draft')}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] sm:text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={() => {
              saveQuotation(draft);
              openQuotationPreview(draft.id, 'quotation');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg border border-primary bg-surface-container-lowest text-primary text-[12px] sm:text-[13px] font-semibold hover:bg-primary-container cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Quote PDF</span>
          </button>

          {draft.status === 'Order Confirmed' ? (
            <button
              type="button"
              onClick={() => {
                saveQuotation(draft);
                openQuotationPreview(draft.id, 'order');
              }}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-accent text-on-emerald text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Order PDF ({draft.orderNo})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConvertOrder}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-accent text-on-emerald text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Convert to Order</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
