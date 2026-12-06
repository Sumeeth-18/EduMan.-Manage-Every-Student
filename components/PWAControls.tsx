'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  BTN_ICON,
  BTN_PRIMARY,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`${BTN_PRIMARY} min-h-[40px] shrink-0 whitespace-nowrap px-3.5 py-2 text-xs`}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`${BTN_SECONDARY} min-h-[40px] shrink-0 whitespace-nowrap px-3 py-2 text-xs`}
        >
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          Install App
        </button>

        <AnimatePresence>
          {showIOSGuide && (
            <motion.div
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowIOSGuide(false);
              }}
              {...MODAL_OVERLAY_MOTION}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
            >
              <motion.div
                {...MODAL_PANEL_MOTION}
                className="w-full max-w-sm rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <div className="flex items-center justify-between">
                  <h3
                    id="ios-install-title"
                    className="text-base font-bold text-[#0A283F] dark:text-[#F5F5F5]"
                  >
                    Install EduMan. on iPhone / iPad
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label="Close install instructions"
                    className={BTN_ICON}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <ol className="mt-3 space-y-2 text-sm text-[#0E324D] dark:text-[#B3CCE0]">
                  <li>1. Tap the Share button in Safari toolbar.</li>
                  <li>2. Scroll down and tap Add to Home Screen.</li>
                  <li>3. Launch EduMan. directly from your home screen.</li>
                </ol>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className={`${BTN_PRIMARY} mt-4 w-full py-2.5 text-sm`}
                >
                  Got it
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-600/30 bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg lg:bottom-4"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Showing cached institute data</span>
    </div>
  );
}
