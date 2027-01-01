import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';

export const GOOGLE_PROMPT_DISMISSED_KEY = 'osmo_google_prompt_dismissed_v1';

export function shouldShowFirstVisitGooglePrompt(): boolean {
  try {
    return localStorage.getItem(GOOGLE_PROMPT_DISMISSED_KEY) !== '1';
  } catch {
    return false;
  }
}

export function dismissFirstVisitGooglePrompt() {
  try {
    localStorage.setItem(GOOGLE_PROMPT_DISMISSED_KEY, '1');
  } catch {
    // storage unavailable
  }
}

export function GoogleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`${className} shrink-0 rounded-full bg-white p-[1px]`} aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

interface GoogleSignInTopButtonProps {
  uiLang: UiLanguage;
  compact?: boolean;
  busy?: boolean;
  onClick: () => void;
}

export function GoogleSignInTopButton({
  uiLang,
  compact = false,
  busy = false,
  onClick,
}: GoogleSignInTopButtonProps) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      aria-label={t(uiLang, 'Continue with Google', 'Google ile devam et')}
      className={
        compact
          ? 'va-subcard inline-flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-xs font-extrabold transition-transform active:scale-95 disabled:opacity-60 cursor-pointer'
          : 'va-subcard inline-flex shrink-0 items-center gap-2 px-3.5 py-2 text-xs font-extrabold transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 cursor-pointer'
      }
    >
      <GoogleIcon className={compact ? 'h-4 w-4' : 'h-4 w-4'} />
      <span className="whitespace-nowrap">
        {compact
          ? t(uiLang, 'Sign in', 'Giriş')
          : t(uiLang, 'Continue with Google', 'Google ile devam et')}
      </span>
    </button>
  );
}

interface FirstVisitGooglePromptProps {
  visible: boolean;
  uiLang: UiLanguage;
  busy?: boolean;
  onSignIn: () => void;
  onDismiss: () => void;
}

/**
 * Non-blocking, one-time Google sign-in card positioned cleanly in the top-right corner
 * for first-time unauthenticated visitors. Never shown to signed-in users and never
 * interrupts again once dismissed.
 */
export function FirstVisitGooglePrompt({
  visible,
  uiLang,
  busy = false,
  onSignIn,
  onDismiss,
}: FirstVisitGooglePromptProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="google-first-visit-prompt"
          initial={{ opacity: 0, y: -12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.96 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          aria-label={t(uiLang, 'Sign in to Zekimo with Google', 'Zekimo’ya Google ile giriş yap')}
          className="va-card fixed right-4 top-16 z-40 w-[min(320px,calc(100vw-2rem))] p-4 shadow-xl md:right-6 md:top-16"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700">
                <GoogleIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">
                  {t(uiLang, 'Sign in to Zekimo', 'Zekimo’ya giriş yap')}
                </p>
                <p className="mt-0.5 text-xs font-medium opacity-75">
                  {t(
                    uiLang,
                    'Save your XP, themes and decks across devices.',
                    'XP’ni, temalarını ve destelerini her cihazda koru.',
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t(uiLang, 'Dismiss', 'Kapat')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onSignIn}
            className="va-btn-primary mt-3.5 inline-flex w-full items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-extrabold uppercase tracking-wide disabled:opacity-60 cursor-pointer"
          >
            <GoogleIcon className="h-4 w-4" />
            {t(uiLang, 'Continue with Google', 'Google ile devam et')}
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
