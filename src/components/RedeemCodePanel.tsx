import { useState } from 'react';
import { CheckCircle2, Gift, History, KeyRound, Loader2, LogIn, Sparkles } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import {
  submitRedeemCode,
  translateProgressionError,
  type CodeRedemptionRecord,
} from '../lib/progressionApi';

interface RedeemCodePanelProps {
  uiLang: UiLanguage;
  signedIn: boolean;
  redemptions: CodeRedemptionRecord[];
  onRequestSignIn: () => void;
  onXpAwarded: (awarded: number, serverLifetimeXp: number) => void;
  onDeveloperActivated: () => void;
  onRefreshState: () => Promise<void>;
}

export function RedeemCodePanel({
  uiLang,
  signedIn,
  redemptions,
  onRequestSignIn,
  onXpAwarded,
  onDeveloperActivated,
  onRefreshState,
}: RedeemCodePanelProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; message: string } | null>(null);
  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned || busy) return;
    if (!signedIn) {
      setFeedback({
        kind: 'err',
        message: t(
          uiLang,
          'Please sign in with your Zekimo account to redeem codes securely.',
          'Kodları güvenli biçimde kullanmak için önce Zekimo hesabınla giriş yap.',
        ),
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await submitRedeemCode(cleaned);
      setCode('');
      if (res.kind === 'developer_activated') {
        setFeedback({
          kind: 'ok',
          message: t(
            uiLang,
            'Developer authorization verified on server. Developer tools are now unlocked.',
            'Geliştirici yetkisi sunucuda doğrulandı. Geliştirici araçları açıldı.',
          ),
        });
        onDeveloperActivated();
        await onRefreshState();
      } else {
        setFeedback({
          kind: 'ok',
          message: t(
            uiLang,
            `Code redeemed! +${res.xp_awarded.toLocaleString(localeCode)} XP added to your Reward Road.`,
            `Kod kullanıldı! Ödül Yoluna +${res.xp_awarded.toLocaleString(localeCode)} XP eklendi.`,
          ),
        });
        onXpAwarded(res.xp_awarded, res.new_lifetime_xp);
        await onRefreshState();
      }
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
    <div className="space-y-5">
      <section className="va-card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="va-xp-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-black">
              {t(uiLang, 'Redeem a Code', 'Kod Kullan')}
            </h2>
            <p className="mt-1 text-xs font-medium opacity-75">
              {t(
                uiLang,
                'Enter an XP code shared by the Zekimo team or community. Every code is validated securely on the server.',
                'Zekimo ekibi veya topluluk tarafından paylaşılan bir XP kodu gir. Tüm kodlar sunucu tarafında güvenli biçimde doğrulanır.',
              )}
            </p>
          </div>
        </div>

        {!signedIn ? (
          <div className="va-inset mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-xs font-bold opacity-80">
              {t(
                uiLang,
                'Sign in to validate and redeem codes to your permanent progression account.',
                'Kodları doğrulamak ve kalıcı ilerleme hesabına eklemek için giriş yap.',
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
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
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
                  placeholder={t(uiLang, 'e.g. ZKM-XXXX-XXXX-XXXX', 'ör. ZKM-XXXX-XXXX-XXXX')}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={64}
                  disabled={busy}
                  aria-label={t(uiLang, 'Redeem code', 'Kod')}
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
                {busy ? t(uiLang, 'Validating…', 'Doğrulanıyor…') : t(uiLang, 'Redeem Code', 'Kodu Kullan')}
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
      </section>

      {/* Redemption history */}
      <section className="va-card p-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 va-accent-text" aria-hidden="true" />
          <h3 className="font-display text-sm font-black uppercase tracking-wider opacity-80">
            {t(uiLang, 'Redemption History', 'Kullanılan Kod Geçmişi')}
          </h3>
        </div>
        {redemptions.length === 0 ? (
          <p className="mt-3 text-xs opacity-65">
            {t(uiLang, 'No codes redeemed on this account yet.', 'Bu hesapta henüz kullanılmış kod yok.')}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {redemptions.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <span className="font-mono font-bold">{item.code_preview || 'ZKM-••••'}</span>
                  <span className="ml-2 opacity-60">
                    {new Date(item.redeemed_at).toLocaleDateString(localeCode)}
                  </span>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  +{item.xp_awarded.toLocaleString(localeCode)} XP
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
