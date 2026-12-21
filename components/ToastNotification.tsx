'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useCrm } from './CrmContext';

export function ToastNotification() {
  const { toast, dismissToast, appMode } = useCrm();

  const Icon =
    toast?.tone === 'error' || toast?.tone === 'warning'
      ? AlertCircle
      : toast?.tone === 'info'
        ? Info
        : CheckCircle2;

  const iconColor =
    toast?.tone === 'error'
      ? 'text-error-container'
      : toast?.tone === 'warning'
        ? 'text-warning-container'
        : toast?.tone === 'info'
          ? 'text-primary-container'
          : 'text-emerald-container';

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`no-print fixed z-50 ${
            appMode === 'staff'
              ? 'bottom-20 left-1/2 -translate-x-1/2 max-w-[92vw] w-max'
              : 'bottom-6 right-6 max-w-md'
          } bg-on-surface text-surface-container-lowest px-4 py-3 rounded-lg shadow-lg flex items-center gap-2.5`}
        >
          <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
          <span className="text-[13px] font-medium leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="ml-2 text-surface-container hover:text-surface-container-lowest cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
