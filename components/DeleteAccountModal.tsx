'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useEduMan } from '@/components/EduManProvider';
import {
  BTN_DANGER_SOLID,
  BTN_ICON,
  BTN_SECONDARY,
  MODAL_OVERLAY_MOTION,
  MODAL_PANEL_MOTION,
} from '@/lib/ui';

export function DeleteAccountModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user, isGuest, memberships, deleteAccount } = useEduMan();
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwnedWarning = memberships.some((m) => m.role === 'owner');
  const canConfirm = confirmText.trim().toUpperCase() === 'DELETE';

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    setError(null);
    setDeleting(true);
    try {
      const res = await deleteAccount(needsPassword ? password : undefined);
      if (res.requiresPasswordReauth) {
        setNeedsPassword(true);
        setError('For your security, enter your current password to confirm account deletion.');
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          {...MODAL_OVERLAY_MOTION}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            {...MODAL_PANEL_MOTION}
            className="w-full max-w-md rounded-xl border border-[#D9E2EA] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#333333] dark:bg-[#1A1A1A]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-red-700 dark:text-red-400">
                <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 id="delete-account-title" className="text-base font-bold">
                  {isGuest ? 'Exit Guest Preview' : 'Delete EduMan Account'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className={BTN_ICON}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#0E324D] dark:text-[#B3CCE0]">
              {isGuest
                ? 'Guest sessions are temporary and do not store permanent personal records. Confirm below to exit.'
                : `This permanently deletes your login profile (${user?.email || 'current account'}) and removes your workspace memberships. This action cannot be undone.`}
            </p>

            {isOwnedWarning && !isGuest && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                You are an institute owner. Removing your account revokes your access; assign another owner/admin beforehand if staff continue using the workspace.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleDelete} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="delete-confirm-input"
                  className="block text-xs font-medium text-[#0A283F] dark:text-[#F5F5F5]"
                >
                  Type <span className="font-code font-bold">DELETE</span> to confirm
                </label>
                <input
                  id="delete-confirm-input"
                  required
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 font-code text-sm text-[#0A283F] focus:border-red-600 focus:outline-none dark:border-[#333333] dark:bg-[#222222] dark:text-[#F5F5F5]"
                />
              </div>

              {needsPassword && (
                <div>
                  <label
                    htmlFor="delete-reauth-pw"
                    className="block text-xs font-medium text-[#0A283F] dark:text-[#F5F5F5]"
                  >
                    Current Account Password *
                  </label>
                  <input
                    id="delete-reauth-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1 w-full rounded-lg border border-[#D9E2EA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0A283F] focus:border-red-600 focus:outline-none dark:border-[#333333] dark:bg-[#222222] dark:text-[#F5F5F5]"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className={`${BTN_SECONDARY} min-h-[38px] px-4 py-1.5 text-xs`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canConfirm || deleting}
                  className={`${BTN_DANGER_SOLID} min-h-[38px] px-4 py-1.5 text-xs`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {deleting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
