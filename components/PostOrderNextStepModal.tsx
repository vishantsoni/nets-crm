'use client';

import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, FolderClosed } from 'lucide-react';
import { getOffsetDateISO } from '@/lib/format';

export type PostOrderChoice = 'close' | 'schedule' | 'keep_open';

interface PostOrderNextStepModalProps {
  open: boolean;
  schoolName: string;
  orderNo?: string;
  canCloseLead: boolean;
  onConfirm: (choice: PostOrderChoice, nextVisitDate?: string) => void;
}

export function PostOrderNextStepModal({
  open,
  schoolName,
  orderNo,
  canCloseLead,
  onConfirm,
}: PostOrderNextStepModalProps) {
  const [selected, setSelected] = useState<'schedule' | 'close'>('schedule');
  const [nextDate, setNextDate] = useState<string>(getOffsetDateISO(30));

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selected === 'schedule') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
      onConfirm('schedule', nextDate);
      return;
    }
    onConfirm('close');
  };

  return (
    <div className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-order-title"
        className="w-full max-w-md max-h-[90dvh] flex flex-col bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-outline-variant flex items-start gap-3 shrink-0">
          <span className="w-10 h-10 rounded-full bg-emerald-container text-on-emerald-container inline-flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="post-order-title" className="font-headline text-[18px] text-on-surface leading-snug">
              Order Confirmed{orderNo ? ` · ${orderNo}` : ''}
            </h2>
            <p className="text-[12px] text-on-surface-variant mt-0.5 leading-relaxed">
              Next Visit Plan Date is mandatory for open leads. Choose what happens next with{' '}
              <strong className="text-on-surface">{schoolName}</strong>:
            </p>
          </div>
        </header>

        <div className="p-5 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-3">
          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
              selected === 'schedule'
                ? 'border-primary bg-primary-container/60'
                : 'border-outline-variant bg-surface hover:bg-surface-container-low'
            }`}
          >
            <input
              type="radio"
              name="post-order-choice"
              checked={selected === 'schedule'}
              onChange={() => setSelected('schedule')}
              className="mt-1 accent-primary"
            />
            <div className="min-w-0 flex-1 flex flex-col gap-2">
              <div className="flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="text-[13px] font-semibold text-on-surface">
                  Schedule Next Order Follow-Up <span className="text-error">*</span>
                </span>
              </div>
              <p className="text-[12px] text-on-surface-variant leading-snug">
                Sets the required next visit reminder and keeps this school open for repeat / next-cycle orders.
              </p>
              {selected === 'schedule' && (
                <div className="flex flex-col gap-2 pt-1">
                  <input
                    type="date"
                    aria-label="Next order follow-up date"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '+15 days', days: 15 },
                      { label: '+30 days', days: 30 },
                      { label: '+90 days', days: 90 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => setNextDate(getOffsetDateISO(preset.days))}
                        className="px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-lowest text-[11px] font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </label>

          {canCloseLead && (
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                selected === 'close'
                  ? 'border-error bg-error-container/50'
                  : 'border-outline-variant bg-surface hover:bg-surface-container-low'
              }`}
            >
              <input
                type="radio"
                name="post-order-choice"
                checked={selected === 'close'}
                onChange={() => setSelected('close')}
                className="mt-1 accent-error"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <FolderClosed className="w-4 h-4 text-error shrink-0" aria-hidden="true" />
                  <span className="text-[13px] font-semibold text-on-surface">
                    Close Lead (Order Done)
                  </span>
                </div>
                <p className="text-[12px] text-on-surface-variant leading-snug mt-0.5">
                  Hides this school and clears follow-ups from staff. Past visit &amp; PO history stays safe and Admin can reopen anytime.
                </p>
              </div>
            </label>
          )}
        </div>

        <footer className="px-5 py-3.5 border-t border-outline-variant bg-surface flex items-center justify-end gap-2 shrink-0">
          <button
            type="submit"
            disabled={selected === 'schedule' && !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            Confirm &amp; Continue
          </button>
        </footer>
      </form>
    </div>
  );
}
