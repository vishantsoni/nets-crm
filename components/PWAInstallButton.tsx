'use client';

import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  collapsed?: boolean;
  variant?: 'sidebar' | 'full' | 'compact';
}

export function PWAInstallButton({
  collapsed = false,
  variant = 'sidebar',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  const baseClass =
    variant === 'full'
      ? 'w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-primary bg-primary-container text-on-primary-container text-[13px] font-semibold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer'
      : variant === 'compact'
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[12px] font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap'
        : `w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-primary bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            collapsed ? 'justify-center px-2' : ''
          }`;

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={collapsed ? 'Install App' : undefined}
        className={baseClass}
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        {!collapsed && <span>{isIOS && !isInstallable ? 'Install on iOS' : 'Install App'}</span>}
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-heading"
            className="w-full max-w-sm rounded-xl bg-surface-container-lowest border border-outline-variant p-6 shadow-xl flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <h3
                id="ios-install-heading"
                className="font-headline text-[18px] text-on-surface"
              >
                Install on iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="text-[13px] text-on-surface-variant flex flex-col gap-2.5 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Tap the{' '}
                  <strong className="text-on-surface inline-flex items-center gap-1">
                    Share <Share className="w-3.5 h-3.5 inline" aria-hidden="true" />
                  </strong>{' '}
                  button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Scroll down and tap <strong className="text-on-surface">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Tap <strong className="text-on-surface">Add</strong> to launch NETS CRM like a native app.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
            >
              Got it
            </button>
          </section>
        </div>
      )}
    </>
  );
}
