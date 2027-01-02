import { useState } from 'react';
import { CheckCircle2, Gift, History, KeyRound, Loader2, LogIn, Sparkles } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import {
  redeemXpCode,
  translateProgressionError,
  type CodeRedemptionRecord,
} from '../lib/progressionApi';
import {
  sandboxGetRedemptions,
  sandboxRedeemXpCode,
} from '../lib/devOverride';

interface RedeemCodePanelProps {
  uiLang: UiLanguage;
  signedIn: boolean;
  devSandboxMode?: boolean;
  currentXp?: number;
  redemptions: CodeRedemptionRecord[];
  onRequestSignIn: () => void;
  onXpAwarded: (awarded: number, serverLifetimeXp: number) => void;
  onRefreshState: () => Promise<void>;
}

/**
 * Normal-user Redeem Code section (lives exclusively inside Settings).
 * Calls the dedicated `redeem_xp_code` RPC in production/authenticated mode,
 * or isolated local sandbox data strictly when the dev-only override is active without auth.
 */
export function RedeemCodePanel({
  uiLang,
  signedIn,
  devSandboxMode = false,
  currentXp = 0,
  redemptions,
  onRequestSignIn,
  onXpAwarded,
  onRefreshState,
}: RedeemCodePanelProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [sandboxHistory, setSandboxHistory] = useState<CodeRedemptionRecord[]>(() =>
    devSandboxMode ? sandboxGetRedemptions() : [],
  );
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; message: string } | null>(null);
  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const canSubmit = signedIn || devSandboxMode;
  const visibleHistory = devSandboxMode && !signedIn ? sandboxHistory : redemptions;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned || busy) return;
    if (!canSubmit) {
      setFeedback({
        kind: 'err',
        message: t(
          uiLang,
          'Please sign in with your Zekimo account to redeem XP codes.',
          'XP kodlarını kullanmak için önce Zekimo hesabınla giriş yap.',
        ),
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res =
        devSandboxMode && !signedIn
          ? sandboxRedeemXpCode(cleaned, currentXp)
          : await redeemXpCode(cleaned);
      setCode('');
      if (devSandboxMode && !signedIn) {
        setSandboxHistory(sandboxGetRedemptions());
      }
      setFeedback({
        kind: 'ok',
        message: t(
          uiLang,
          `Code redeemed! +${res.xp_awarded.toLocaleString(localeCode)} XP added to your account.`,
          `Kod başarıyla kullanıldı! Hesabına +${res.xp_awarded.toLocaleString(localeCode)} XP eklendi.`,
        ),
      });
      onXpAwarded(res.xp_awarded, res.new_lifetime_xp);
      await onRefreshState();
    } catch (err) {
      setFeedback({
        kind: 'err',
        message: translateProgressionError(err, uiLang),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="settings-redeem-heading" className="va-card space-y-4 p-6">
      <div className="flex items-start gap-3">
        <span className="va-xp-badge flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
          <Gift className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="settings-redeem-heading" className="flex flex-wrap items-center gap-2 font-display text-xl font-bold">
            {t(uiLang, 'Redeem Code', 'Kod Kullan')}
            {devSandboxMode && !signedIn && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                {t(uiLang, 'Dev Sandbox', 'Geliştirme Testi')}
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            {t(
              uiLang,
              'Enter an official or community XP code to add permanent XP to your Reward Road.',
              'Ödül Yoluna kalıcı XP eklemek için sana verilen veya toplulukta paylaşılan XP kodunu gir.',
            )}
          </p>
        </div>
      </div>

      {!canSubmit ? (
        <div className="va-inset flex flex-wrap items-center justify-between gap-3 p-3.5">
          <p className="text-xs font-bold opacity-80">
            {t(
              uiLang,
              'Sign in to validate and redeem XP codes securely on the server.',
              'XP kodlarını sunucuda güvenle doğrulayıp kullanmak için giriş yap.',
            )}
          </p>
          <button
            type="button"
            onClick={onRequestSignIn}
            className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            {t(uiLang, 'Sign in', 'Giriş yap')}
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <KeyRound
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-45"
                aria-hidden="true"
              />
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t(uiLang, 'e.g. ZEKIMO100, WELCOME250', 'ör. ZEKIMO100, WELCOME250')}
                autoComplete="off"
                spellCheck={false}
                maxLength={64}
                disabled={busy}
                aria-label={t(uiLang, 'XP Redeem Code', 'XP Kodu')}
                className="va-input w-full py-2.5 pl-9 pr-3 font-mono text-sm font-bold uppercase tracking-wider"
              />
            </div>
            <button
              type="submit"
              disabled={busy || code.trim().length < 4}
              className="va-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-black tracking-wide disabled:opacity-45 cursor-pointer"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {busy ? t(uiLang, 'Validating…', 'Doğrulanıyor…') : t(uiLang, 'Redeem', 'Kullan')}
            </button>
          </div>

          {feedback && (
            <div
              role={feedback.kind === 'err' ? 'alert' : 'status'}
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                feedback.kind === 'ok'
                  ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-400/50 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {feedback.kind === 'ok' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
              <span>{feedback.message}</span>
            </div>
          )}
        </form>
      )}

      {/* User's own redemption history */}
      {visibleHistory.length > 0 && (
        <div className="border-t border-slate-200/60 pt-4 dark:border-slate-700/60">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider opacity-70">
            <History className="h-3.5 w-3.5 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Redemption History', 'Kod Kullanım Geçmişi')}
          </div>
          <ul className="mt-2.5 divide-y divide-slate-200/50 dark:divide-slate-700/50">
            {visibleHistory.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-mono font-bold">{item.code_preview || 'ZKM-••••'}</span>
                  <span className="ml-2 opacity-60">
                    {new Date(item.redeemed_at).toLocaleDateString(localeCode)}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  +{item.xp_awarded.toLocaleString(localeCode)} XP
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
