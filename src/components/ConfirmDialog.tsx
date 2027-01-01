import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';

export interface ConfirmDialogProps {
  open: boolean;
  uiLang: UiLanguage;
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * Reusable, theme-aware confirmation dialog with double-submission protection
 * and smooth spring/ease transitions.
 */
export function ConfirmDialog({
  open,
  uiLang,
  title,
  message,
  detail,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setBusy(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="confirm-dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!busy) onCancel();
          }}
          role="presentation"
        >
          <motion.div
            key="confirm-dialog-panel"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="va-confirm-title"
            aria-describedby="va-confirm-message"
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="va-modal w-full max-w-md p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    destructive
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'va-accent-bg'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 id="va-confirm-title" className="font-display text-lg font-extrabold leading-tight">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                aria-label={t(uiLang, 'Close', 'Kapat')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100 disabled:opacity-30 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div id="va-confirm-message" className="mt-3 space-y-1.5">
              <p className="text-sm font-bold leading-relaxed">{message}</p>
              {detail && (
                <p className="text-xs leading-relaxed opacity-75">{detail}</p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="va-btn-secondary px-4 py-2 text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {cancelLabel ?? t(uiLang, 'Cancel', 'İptal')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirm()}
                className={`inline-flex items-center justify-center px-4 py-2 text-xs font-extrabold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer va-radius-sm ${
                  destructive
                    ? 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500'
                    : 'va-btn-primary'
                }`}
              >
                {busy
                  ? t(uiLang, 'Deleting…', 'Siliniyor…')
                  : (confirmLabel ?? t(uiLang, 'Delete', 'Sil'))}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
