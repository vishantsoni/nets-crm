'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, FileCheck2, FileText, Printer, Share2 } from 'lucide-react';
import { useCrm } from './CrmContext';
import { computeQuotationTotals, formatINR, formatINRNumber, getTodayISO } from '@/lib/format';
import { ORDER_FULFILLMENT_STAGES, OrderFulfillmentStage } from '@/lib/types';

export function QuotationPreviewView() {
  const {
    quotations,
    companySettings,
    activeQuotationId,
    previewMode,
    setPreviewMode,
    openQuotationEditor,
    convertQuotationToOrder,
    updateOrderStage,
    isAdminAuth,
    showToast,
  } = useCrm();

  const quote = useMemo(
    () => quotations.find((q) => q.id === activeQuotationId) ?? quotations[0],
    [quotations, activeQuotationId]
  );
  const [noteDraft, setNoteDraft] = useState<string>(quote?.orderNotes ?? '');

  if (!quote) {
    return (
      <div className="p-8 text-center">
        <p className="text-[14px] text-on-surface-variant">No document selected.</p>
      </div>
    );
  }

  const isConfirmedOrder = quote.status === 'Order Confirmed' || Boolean(quote.orderNo);
  const showOrderDocument = isConfirmedOrder && previewMode === 'order';

  const totals = computeQuotationTotals(quote.items, quote.otherCharges);
  const bank = quote.bankSnapshot;
  const orderDate = quote.orderConfirmedAt || quote.date || getTodayISO();

  const handleConvertOrder = () => {
    const orderNo = convertQuotationToOrder(quote.id);
    if (orderNo) {
      setPreviewMode('order');
    }
  };

  const handlePrint = () => {
    const previousTitle = document.title;
    const docId = showOrderDocument
      ? `NETS_Order_${(quote.orderNo || quote.quoteNo).replace(/[^a-zA-Z0-9_-]/g, '_')}`
      : `NETS_Quotation_${quote.quoteNo.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    document.title = docId;
    window.print();
    setTimeout(() => {
      document.title = previousTitle;
    }, 300);
  };

  const handleShare = () => {
    const summary = showOrderDocument
      ? `Order ${quote.orderNo ?? ''} (Ref ${quote.quoteNo}) for ${quote.customerName} — Total ${formatINR(totals.grandTotal, true)}`
      : `Quotation ${quote.quoteNo} for ${quote.customerName} — Grand Total ${formatINR(totals.grandTotal, true)}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(summary);
    }
    showToast(
      showOrderDocument
        ? `Copied order summary for ${quote.orderNo ?? quote.quoteNo}`
        : `Copied quotation summary for ${quote.quoteNo}`
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-surface-container-low">
      {/* Top Preview Toolbar */}
      <header className="no-print lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-3 sm:px-6 py-2.5 sm:py-0 sm:h-14 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <button
            type="button"
            onClick={() => openQuotationEditor(quote.id)}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] sm:text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {isConfirmedOrder ? (
            <div
              role="tablist"
              aria-label="Document PDF type"
              className="inline-flex p-0.5 rounded-lg bg-surface-container-low border border-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!showOrderDocument}
                onClick={() => setPreviewMode('quotation')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
                  !showOrderDocument
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quote PDF</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showOrderDocument}
                onClick={() => setPreviewMode('order')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
                  showOrderDocument
                    ? 'bg-emerald-accent text-on-emerald'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Order PDF</span>
              </button>
            </div>
          ) : (
            <span className="text-[14px] font-semibold text-on-surface truncate hidden md:inline">
              A4 Quotation Preview
            </span>
          )}

          <span
            className={`font-mono text-[11px] sm:text-[12px] font-semibold px-2 py-0.5 rounded tabular-nums shrink-0 ${
              showOrderDocument
                ? 'bg-emerald-container text-on-emerald-container'
                : 'bg-primary-container text-on-primary-container'
            }`}
          >
            {showOrderDocument ? quote.orderNo : quote.quoteNo}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isConfirmedOrder && (
            <button
              type="button"
              onClick={handleConvertOrder}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] sm:text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span className="hidden sm:inline">Generate Order &amp; PDF</span>
              <span className="sm:hidden">Order</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share document summary"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] sm:text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-[12px] sm:text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap ${
              showOrderDocument
                ? 'bg-emerald-accent text-on-emerald'
                : 'bg-primary text-on-primary'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>{showOrderDocument ? 'Print Order PDF' : 'Export PDF'}</span>
          </button>
        </div>
      </header>

      {/* Admin Order Fulfillment Flow (hidden when printing) */}
      {isConfirmedOrder && isAdminAuth && !quote.deletedAt && (
        <section
          aria-label="Order fulfillment flow"
          className="no-print max-w-[794px] w-full mx-auto mt-3 px-3 sm:px-0"
        >
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-on-surface">
                Order Fulfillment Stage · {quote.orderNo || quote.quoteNo}
              </span>
              {quote.orderStageUpdatedAt && (
                <span className="text-[11px] text-on-surface-variant tabular-nums">
                  Updated: {quote.orderStageUpdatedAt}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ORDER_FULFILLMENT_STAGES.map((stage) => {
                const currentStage: OrderFulfillmentStage = quote.orderStage ?? 'Confirmed';
                const active = currentStage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => updateOrderStage(quote.id, stage, noteDraft)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? stage === 'Cancelled'
                          ? 'bg-error text-on-error'
                          : 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Dispatch / courier / LR note (optional)..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-[12px] text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  updateOrderStage(quote.id, quote.orderStage ?? 'Confirmed', noteDraft)
                }
                className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[12px] font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer shrink-0"
              >
                Save Note
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Helper hint on Order PDF mode (hidden when printing) */}
      {showOrderDocument && (
        <div className="no-print px-4 pt-3 text-center text-[12px] text-on-surface-variant">
          Customer sign-off copy ready — print or save as PDF to collect institution signature &amp; stamp.
        </div>
      )}

      {/* A4 Sheet — scrollable horizontally on small mobile screens, exact A4 on desktop & print */}
      <main className="print-main-container flex-1 py-4 px-2 sm:py-6 sm:px-4 overflow-x-auto">
        <article
          aria-label={
            showOrderDocument
              ? 'Printable A4 Order Confirmation Document'
              : 'Printable A4 Quotation Document'
          }
          className="print-only-sheet w-[794px] sm:w-full max-w-[794px] min-h-[1040px] mx-auto bg-white text-black border border-outline-variant shadow-md px-8 sm:px-10 py-8 sm:py-10 flex flex-col font-sans"
        >
          {/* Header */}
          <header className="flex items-start justify-between gap-6 pb-5 border-b border-black">
            <div className="flex items-start gap-3 min-w-0">
              {companySettings.logoDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={companySettings.logoDataUrl}
                  alt={companySettings.companyName}
                  className="w-12 h-12 object-contain shrink-0"
                />
              )}
              <div className="min-w-0">
                <h1 className="text-[20px] font-bold tracking-tight text-black leading-tight uppercase">
                  {companySettings.companyName}
                </h1>
                <p className="text-[12.5px] text-black mt-1.5 leading-snug">
                  {companySettings.address}
                </p>
                <p className="text-[12.5px] text-black mt-1.5 tabular-nums">
                  Phone: {companySettings.phone} | GSTIN: {companySettings.gstin}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[20px] font-bold tracking-wide text-black uppercase leading-tight">
                {showOrderDocument ? 'ORDER CONFIRMATION' : 'QUOTATION'}
              </p>
              <p className="text-[11px] font-medium text-black mt-1.5">
                {showOrderDocument
                  ? `${companySettings.companyName} • Customer Signed Copy`
                  : `${companySettings.companyName} • A4 Document`}
              </p>
              {showOrderDocument ? (
                <p className="text-[11.5px] font-bold text-black mt-1 tabular-nums">
                  Order No: {quote.orderNo}
                </p>
              ) : (
                quote.orderNo && (
                  <p className="text-[11px] font-semibold text-black mt-1 tabular-nums">
                    Order: {quote.orderNo}
                  </p>
                )
              )}
            </div>
          </header>

          {/* Customer & Document Details */}
          <section className="grid grid-cols-12 gap-6 pt-5 pb-6 text-[12.5px] leading-snug">
            <div className="col-span-7 flex flex-col gap-2">
              <h2 className="text-[13px] font-bold uppercase tracking-wide text-black">
                CUSTOMER
              </h2>
              <p className="text-[13px] font-bold text-black mt-0.5">
                {quote.customerName || '—'}
              </p>
              <p className="text-[12.5px] text-black whitespace-pre-line">
                {quote.customerAddress || '—'}
              </p>
              <p className="text-[12.5px] text-black tabular-nums">
                GSTIN: {quote.customerGstin || 'N/A'} | Phone: {quote.customerPhone || 'N/A'}
              </p>
              <p className="text-[12.5px] text-black">
                State: {quote.customerState || '—'}
              </p>
            </div>

            <div className="col-span-5 flex flex-col gap-2">
              <h2 className="text-[13px] font-bold uppercase tracking-wide text-black">
                {showOrderDocument ? 'ORDER DETAILS' : 'DOCUMENT DETAILS'}
              </h2>
              <div className="flex flex-col gap-1.5 mt-0.5 text-[12.5px] text-black">
                {showOrderDocument ? (
                  <>
                    <p>
                      <span className="font-bold">Order No:</span>{' '}
                      <span className="tabular-nums font-bold">{quote.orderNo}</span>
                    </p>
                    <p>
                      <span className="font-bold">Order Date:</span>{' '}
                      <span className="tabular-nums">{orderDate}</span>
                    </p>
                    <p>
                      <span className="font-bold">Quotation Ref:</span>{' '}
                      <span className="tabular-nums">{quote.quoteNo}</span>
                    </p>
                    <p>
                      <span className="font-bold">Reference / Visit:</span>{' '}
                      <span>{quote.reference || '—'}</span>
                    </p>
                    <p>
                      <span className="font-bold">Prepared By:</span>{' '}
                      <span>{quote.preparedBy ? quote.preparedBy.split('(')[0].trim() : '—'}</span>
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      <span className="font-bold">No:</span>{' '}
                      <span className="tabular-nums">{quote.quoteNo}</span>
                    </p>
                    <p>
                      <span className="font-bold">Date:</span>{' '}
                      <span className="tabular-nums">{quote.date}</span>
                    </p>
                    <p>
                      <span className="font-bold">Valid Until:</span>{' '}
                      <span className="tabular-nums">{quote.validUntil}</span>
                    </p>
                    <p>
                      <span className="font-bold">Reference / PO:</span>{' '}
                      <span>{quote.orderNo || quote.reference || ''}</span>
                    </p>
                    <p>
                      <span className="font-bold">Prepared By:</span>{' '}
                      <span>{quote.preparedBy ? quote.preparedBy.split('(')[0].trim() : ''}</span>
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Line Items Table (exact 10-column bordered grid) */}
          <section className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-[11.5px] text-black">
              <thead>
                <tr className="bg-[#EFEFEF]">
                  <th className="border border-black px-1.5 py-2 text-left font-bold w-6">#</th>
                  <th className="border border-black px-2 py-2 text-left font-bold">
                    Description
                  </th>
                  <th className="border border-black px-1.5 py-2 text-left font-bold w-12">
                    HSN
                  </th>
                  <th className="border border-black px-1.5 py-2 text-right font-bold w-12">
                    Qty
                  </th>
                  <th className="border border-black px-1.5 py-2 text-left font-bold w-11">
                    Unit
                  </th>
                  <th className="border border-black px-1.5 py-2 text-right font-bold w-14">
                    Rate
                  </th>
                  <th className="border border-black px-2 py-2 text-right font-bold w-24">
                    Taxable
                  </th>
                  <th className="border border-black px-1.5 py-2 text-right font-bold w-11">
                    GST
                  </th>
                  <th className="border border-black px-1.5 py-2 text-right font-bold w-14">
                    Tax
                  </th>
                  <th className="border border-black px-2 py-2 text-right font-bold w-24">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {quote.items.map((item, idx) => {
                  const taxable = (Number(item.qty) || 0) * (Number(item.rate) || 0);
                  const tax = taxable * ((Number(item.gstPercent) || 0) / 100);
                  const lineTotal = taxable + tax;
                  return (
                    <tr key={item.id} className="align-top">
                      <td className="border border-black px-1.5 py-1.5 tabular-nums">{idx + 1}</td>
                      <td className="border border-black px-2 py-1.5 leading-snug">
                        {item.description}
                      </td>
                      <td className="border border-black px-1.5 py-1.5 tabular-nums">
                        {item.hsn}
                      </td>
                      <td className="border border-black px-1.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {item.qty}
                      </td>
                      <td className="border border-black px-1.5 py-1.5 whitespace-nowrap">
                        {item.unit}
                      </td>
                      <td className="border border-black px-1.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {formatINRNumber(item.rate, true)}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {formatINRNumber(taxable, true)}
                      </td>
                      <td className="border border-black px-1.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {item.gstPercent}%
                      </td>
                      <td className="border border-black px-1.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {formatINRNumber(tax, true)}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                        {formatINRNumber(lineTotal, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Terms & Conditions + Totals Table */}
          <section className="grid grid-cols-12 gap-6 pt-3 items-start text-[12px] text-black">
            <div className="col-span-8 flex flex-col gap-1.5 pr-2">
              <h3 className="text-[12.5px] font-bold text-black">
                {showOrderDocument ? 'Order Terms & Bank Details' : 'Terms & Conditions'}
              </h3>
              <p className="text-[12px] leading-relaxed whitespace-pre-line text-black">
                {quote.termsConditions ||
                  'Quotation is valid until the date mentioned above. Prices are subject to the stated GST and specifications.'}
              </p>

              <div className="mt-3 pt-2 border-t border-black/25 text-[11.5px] leading-snug text-black flex flex-col gap-0.5">
                {quote.dispatchTime && (
                  <p>
                    <span className="font-semibold">Dispatch Time:</span> {quote.dispatchTime}
                  </p>
                )}
                {quote.paymentTerms && (
                  <p>
                    <span className="font-semibold">Payment Terms:</span> {quote.paymentTerms}
                  </p>
                )}
                <p className="tabular-nums">
                  <span className="font-semibold">Bank:</span> {bank.bankName} ({bank.branch}) |{' '}
                  <span className="font-semibold">A/C:</span> {bank.accountNo} |{' '}
                  <span className="font-semibold">IFSC:</span> {bank.ifsc}
                </p>
                <p className="font-bold mt-0.5">{companySettings.mandatoryPaymentNote}</p>
              </div>
            </div>

            <div className="col-span-4">
              <table className="w-full border-collapse border border-black text-[12px] text-black">
                <tbody>
                  <tr>
                    <td className="border border-black px-2 py-1.5">Taxable Amount</td>
                    <td className="border border-black px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                      ₹ {formatINRNumber(totals.taxableTotal, true)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1.5">GST Total</td>
                    <td className="border border-black px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                      ₹ {formatINRNumber(totals.gstTotal, true)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black px-2 py-1.5">Other Charges</td>
                    <td className="border border-black px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                      ₹ {formatINRNumber(totals.otherCharges, true)}
                    </td>
                  </tr>
                  <tr className="bg-[#EFEFEF] font-bold">
                    <td className="border border-black px-2 py-2">
                      {showOrderDocument ? 'Order Total' : 'Grand Total'}
                    </td>
                    <td className="border border-black px-2 py-2 text-right tabular-nums whitespace-nowrap">
                      ₹ {formatINRNumber(totals.grandTotal, true)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Amount in Words */}
          <section className="pt-5 text-[12.5px] font-bold text-black">
            Amount in words: {totals.amountInWords}
          </section>

          {showOrderDocument ? (
            <>
              {/* Customer Declaration & Acceptance Box */}
              <section className="mt-6 border border-black p-4 flex flex-col gap-4">
                <p className="text-[11.5px] leading-snug text-black">
                  <span className="font-bold uppercase">Customer Declaration:</span> We hereby
                  confirm this purchase order for the items, quantities, rates, and terms listed
                  above. Please proceed with processing and dispatch as agreed. All payments will
                  be made directly to the bank account specified above.
                </p>

                <div className="grid grid-cols-2 gap-6 pt-2 text-[12px] text-black">
                  {/* Customer Signature & Stamp */}
                  <div className="flex flex-col justify-between border-r border-black/30 pr-5">
                    <p className="font-bold uppercase text-[11.5px]">
                      Customer Acceptance &amp; Signature
                    </p>
                    <div className="h-16" aria-hidden="true" />
                    <div className="border-t border-black pt-1.5 flex flex-col gap-1.5 text-[11.5px]">
                      <p className="font-semibold">Signature with School / Institution Stamp</p>
                      <p>Name: ____________________________</p>
                      <p>Designation: _______________________</p>
                      <p>Date: ___________ &nbsp; Phone: ____________</p>
                    </div>
                  </div>

                  {/* Company Signatory */}
                  <div className="flex flex-col justify-between pl-1 text-right">
                    <p className="font-bold text-[12px]">For {companySettings.companyName}</p>
                    <div className="h-16" aria-hidden="true" />
                    <div className="border-t border-black pt-1.5 flex flex-col gap-1.5 text-[11.5px]">
                      <p className="font-semibold">Authorised Signatory</p>
                      <p>
                        Prepared By:{' '}
                        {quote.preparedBy ? quote.preparedBy.split('(')[0].trim() : 'NETS Sales'}
                      </p>
                      <p className="tabular-nums">Order Date: {orderDate}</p>
                    </div>
                  </div>
                </div>
              </section>

              <footer className="pt-4 text-[11px] text-black flex items-center justify-between">
                <span>Please retain a signed copy for both customer and NETS office records.</span>
                <span className="tabular-nums font-semibold">Ref: {quote.quoteNo}</span>
              </footer>
            </>
          ) : (
            <>
              {/* Authorised Signatory (Quotation Mode) */}
              <section className="pt-12 flex flex-col items-end text-[12.5px] text-black">
                <p className="font-bold">For {companySettings.companyName}</p>
                <div className="h-14" aria-hidden="true" />
                <p>Authorised Signatory</p>
              </section>

              {/* Bottom Caption */}
              <footer className="pt-4 text-[11.5px] text-black">
                This quotation is subject to agreed specifications and terms.
              </footer>
            </>
          )}
        </article>
      </main>
    </div>
  );
}
