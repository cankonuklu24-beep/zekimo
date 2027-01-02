import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  ClipboardCopy,
  Check,
  Gift,
  MinusCircle,
  PlusCircle,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
  Terminal,
  Unlock,
} from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { REWARD_ROAD_MILESTONES } from '../lib/rewardRoad';
import {
  devCreateRedeemCode,
  devDeactivateRedeemCode,
  devGrantXp,
  devRemoveXp,
  devUnlockReward,
  fetchDevDashboardData,
  translateProgressionError,
  type DevDashboardData,
} from '../lib/progressionApi';
import { ConfirmDialog } from './ConfirmDialog';

interface DeveloperPanelProps {
  uiLang: UiLanguage;
  currentUserId: string;
  onSelfProgressionUpdated: (newXp: number | null, manualUnlocks?: string[]) => void;
}

/**
 * Server-authorized Developer Administration Panel.
 * Only rendered when `is_developer` is verified true by Supabase;
 * every action re-verifies authorization server-side and writes to `developer_audit_logs`.
 */
export function DeveloperPanel({
  uiLang,
  currentUserId,
  onSelfProgressionUpdated,
}: DeveloperPanelProps) {
  const [targetUserId, setTargetUserId] = useState(currentUserId);
  const [data, setData] = useState<DevDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // XP grant/remove inputs
  const [xpAmount, setXpAmount] = useState('500');
  const [xpReason, setXpReason] = useState('');
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  // Manual reward unlock
  const [selectedRewardId, setSelectedRewardId] = useState(REWARD_ROAD_MILESTONES[3]?.id ?? '');
  const [rewardReason, setRewardReason] = useState('');

  // Redeem code generator
  const [customCode, setCustomCode] = useState('');
  const [codeXp, setCodeXp] = useState('500');
  const [codeMaxUses, setCodeMaxUses] = useState('1');
  const [codeExpiresAt, setCodeExpiresAt] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';

  const loadData = useCallback(
    async (uid?: string) => {
      setLoading(true);
      try {
        const res = await fetchDevDashboardData(uid ?? targetUserId);
        setData(res);
      } catch (err) {
        setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
      } finally {
        setLoading(false);
      }
    },
    [targetUserId, uiLang],
  );

  useEffect(() => {
    void loadData(currentUserId);
  }, [currentUserId, loadData]);

  const handleGrantXp = async () => {
    const amount = Number(xpAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setMsg(null);
    try {
      const res = await devGrantXp(targetUserId, amount, xpReason || 'Admin XP grant');
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `Granted +${amount.toLocaleString(localeCode)} XP (new lifetime XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
          `+${amount.toLocaleString(localeCode)} XP eklendi (yeni toplam XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
        ),
      });
      if (res.user_id === currentUserId) {
        onSelfProgressionUpdated(res.lifetime_xp);
      }
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  const handleConfirmRemoveXp = async () => {
    const amount = Number(xpAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setConfirmRemoveOpen(false);
      return;
    }
    setMsg(null);
    try {
      const res = await devRemoveXp(targetUserId, amount, xpReason || 'Admin XP adjustment', true);
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `Adjusted XP by -${amount.toLocaleString(localeCode)} (new lifetime XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
          `XP -${amount.toLocaleString(localeCode)} olarak düzeltildi (yeni toplam XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
        ),
      });
      if (res.user_id === currentUserId) {
        onSelfProgressionUpdated(res.lifetime_xp);
      }
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    } finally {
      setConfirmRemoveOpen(false);
    }
  };

  const handleUnlockReward = async () => {
    if (!selectedRewardId) return;
    setMsg(null);
    try {
      const res = await devUnlockReward(targetUserId, selectedRewardId, rewardReason || 'Admin unlock');
      setMsg({
        kind: 'ok',
        text: t(uiLang, `Unlocked reward ${selectedRewardId}.`, `${selectedRewardId} ödülü açıldı.`),
      });
      if (res.user_id === currentUserId) {
        onSelfProgressionUpdated(null, res.manual_reward_unlocks);
      }
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const xpVal = Number(codeXp);
    if (!Number.isFinite(xpVal) || xpVal <= 0) return;
    const maxUsesVal = codeMaxUses.trim() === '' ? null : Math.max(1, Math.round(Number(codeMaxUses)));
    const expiresIso = codeExpiresAt ? new Date(codeExpiresAt).toISOString() : null;
    setMsg(null);
    setGeneratedCode(null);
    try {
      const created = await devCreateRedeemCode({
        customCode: customCode.trim() || undefined,
        xpReward: xpVal,
        maxUses: maxUsesVal,
        expiresAt: expiresIso,
      });
      setGeneratedCode(created.code);
      setCustomCode('');
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `Created redeem code (${created.xp_reward} XP). Copy it now — plain codes are never stored.`,
          `Kod oluşturuldu (${created.xp_reward} XP). Şimdi kopyala — açık kodlar sunucuda saklanmaz.`,
        ),
      });
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header banner */}
      <section className="va-card border-amber-400/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Terminal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-black">
                {t(uiLang, 'Developer Mode', 'Geliştirici Modu')}
              </h2>
              <p className="text-xs opacity-75">
                {t(
                  uiLang,
                  'Server-authorized progression administration. Every action is recorded in the audit log.',
                  'Sunucu yetkili ilerleme yönetimi. Yapılan her işlem denetim günlüğüne kaydedilir.',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadData(targetUserId)}
            disabled={loading}
            className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t(uiLang, 'Refresh', 'Yenile')}
          </button>
        </div>

        {msg && (
          <div
            role={msg.kind === 'err' ? 'alert' : 'status'}
            className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-bold ${
              msg.kind === 'ok'
                ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-400/50 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {msg.text}
          </div>
        )}
      </section>

      {/* Account Inspector & XP Tools */}
      <section className="va-card space-y-4 p-5">
        <h3 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-wider opacity-80">
          <Search className="h-4 w-4 va-accent-text" aria-hidden="true" />
          {t(uiLang, 'Account XP & Reward Inspector', 'Hesap XP ve Ödül Denetimi')}
        </h3>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            placeholder="User UUID"
            className="va-input flex-1 px-3 py-2 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => void loadData(targetUserId)}
            className="va-btn-secondary px-4 py-2 text-xs font-extrabold cursor-pointer"
          >
            {t(uiLang, 'Inspect', 'İncele')}
          </button>
        </div>

        {data && (
          <div className="va-inset grid gap-3 p-3.5 sm:grid-cols-2">
            <div>
              <span className="text-[11px] font-bold uppercase opacity-60">
                {t(uiLang, 'Server Lifetime XP', 'Sunucu Toplam XP')}
              </span>
              <p className="font-display text-2xl font-black tabular-nums">
                {data.inspected.lifetime_xp.toLocaleString(localeCode)} XP
              </p>
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase opacity-60">
                {t(uiLang, 'Manual Reward Unlocks', 'Manuel Açılan Ödüller')}
              </span>
              <p className="mt-1 font-mono text-xs font-semibold">
                {data.inspected.manual_reward_unlocks.length > 0
                  ? data.inspected.manual_reward_unlocks.join(', ')
                  : t(uiLang, 'None', 'Yok')}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="number"
            min={1}
            max={500000}
            value={xpAmount}
            onChange={(e) => setXpAmount(e.target.value)}
            placeholder="XP"
            className="va-input px-3 py-2 text-sm font-bold tabular-nums"
          />
          <input
            type="text"
            value={xpReason}
            onChange={(e) => setXpReason(e.target.value)}
            placeholder={t(uiLang, 'Reason (recorded in audit log)', 'Sebep (denetim günlüğüne yazılır)')}
            className="va-input px-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleGrantXp()}
            className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {t(uiLang, 'Grant XP', 'XP Ekle')}
          </button>
          <button
            type="button"
            onClick={() => setConfirmRemoveOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/10 px-4 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer"
          >
            <MinusCircle className="h-4 w-4" aria-hidden="true" />
            {t(uiLang, 'Remove XP (Admin Correction)', 'XP Azalt (Yönetici Düzeltmesi)')}
          </button>
        </div>

        {/* Manual Reward Unlock */}
        <div className="border-t border-slate-200/60 pt-4 dark:border-slate-700/60">
          <label className="text-xs font-extrabold opacity-80">
            {t(uiLang, 'Unlock specific reward milestone', 'Belirli bir ödülü aç')}
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedRewardId}
              onChange={(e) => setSelectedRewardId(e.target.value)}
              className="va-widget-select flex-1 py-2 text-xs"
            >
              {REWARD_ROAD_MILESTONES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.xpRequired} XP · {uiLang === 'tr' ? m.titleTr : m.titleEn} ({m.id})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={rewardReason}
              onChange={(e) => setRewardReason(e.target.value)}
              placeholder={t(uiLang, 'Reason', 'Sebep')}
              className="va-input sm:w-44 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => void handleUnlockReward()}
              className="va-btn-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Unlock', 'Aç')}
            </button>
          </div>
        </div>
      </section>

      {/* Redeem Code Manager */}
      <section className="va-card space-y-4 p-5">
        <h3 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-wider opacity-80">
          <Gift className="h-4 w-4 va-accent-text" aria-hidden="true" />
          {t(uiLang, 'Generate & Manage Redeem Codes', 'Ödül Kodu Oluştur ve Yönet')}
        </h3>

        <form onSubmit={(e) => void handleCreateCode(e)} className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            value={customCode}
            onChange={(e) => setCustomCode(e.target.value)}
            placeholder={t(uiLang, 'Auto-random if blank', 'Boşsa rastgele kod')}
            className="va-input px-3 py-2 font-mono text-xs uppercase"
          />
          <input
            type="number"
            min={1}
            max={500000}
            value={codeXp}
            onChange={(e) => setCodeXp(e.target.value)}
            placeholder="XP"
            className="va-input px-3 py-2 text-xs font-bold"
          />
          <input
            type="number"
            min={1}
            value={codeMaxUses}
            onChange={(e) => setCodeMaxUses(e.target.value)}
            placeholder={t(uiLang, 'Max uses (blank = ∞)', 'Limit (boş = sınırsız)')}
            className="va-input px-3 py-2 text-xs"
          />
          <input
            type="datetime-local"
            value={codeExpiresAt}
            onChange={(e) => setCodeExpiresAt(e.target.value)}
            className="va-input px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="va-btn-primary sm:col-span-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {t(uiLang, 'Generate New XP Code', 'Yeni XP Kodu Oluştur')}
          </button>
        </form>

        {generatedCode && (
          <div className="va-inset flex flex-wrap items-center justify-between gap-2 border border-emerald-400/50 p-3">
            <span className="font-mono text-sm font-black tracking-wider">{generatedCode}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(generatedCode);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              {copiedCode ? t(uiLang, 'Copied', 'Kopyalandı') : t(uiLang, 'Copy code', 'Kodu kopyala')}
            </button>
          </div>
        )}

        {data && data.codes.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/60 opacity-65 dark:border-slate-700/60">
                  <th className="py-2 pr-3">{t(uiLang, 'Code', 'Kod')}</th>
                  <th className="py-2 pr-3">XP</th>
                  <th className="py-2 pr-3">{t(uiLang, 'Uses', 'Kullanım')}</th>
                  <th className="py-2 pr-3">{t(uiLang, 'Status', 'Durum')}</th>
                  <th className="py-2 text-right">{t(uiLang, 'Action', 'İşlem')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700/50">
                {data.codes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-3 font-mono font-bold">{c.code_preview}</td>
                    <td className="py-2 pr-3 font-bold tabular-nums">+{c.xp_reward}</td>
                    <td className="py-2 pr-3 tabular-nums">
                      {c.uses_count} / {c.max_uses ?? '∞'}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          c.active
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-500/15 opacity-60'
                        }`}
                      >
                        {c.active ? t(uiLang, 'Active', 'Aktif') : t(uiLang, 'Inactive', 'Pasif')}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      {c.active && (
                        <button
                          type="button"
                          onClick={async () => {
                            await devDeactivateRedeemCode(c.id);
                            await loadData(targetUserId);
                          }}
                          className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer"
                        >
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          {t(uiLang, 'Disable', 'Kapat')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Audit Log & Recent Redemptions */}
      {data && (
        <section className="va-card space-y-3 p-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-wider opacity-80">
            <ScrollText className="h-4 w-4 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Developer Audit Log', 'Geliştirici Denetim Günlüğü')}
          </h3>
          {data.audit_logs.length === 0 ? (
            <p className="text-xs opacity-65">{t(uiLang, 'No audit events recorded yet.', 'Henüz kayıt yok.')}</p>
          ) : (
            <ul className="max-h-56 space-y-1.5 overflow-y-auto text-[11px]">
              {data.audit_logs.map((entry) => (
                <li key={entry.id} className="va-inset flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div>
                    <span className="font-mono font-extrabold va-accent-text">{entry.action}</span>
                    <span className="ml-2 font-mono opacity-70">{JSON.stringify(entry.payload)}</span>
                  </div>
                  <span className="opacity-55 tabular-nums">
                    {new Date(entry.created_at).toLocaleString(localeCode)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ConfirmDialog
        open={confirmRemoveOpen}
        uiLang={uiLang}
        title={t(uiLang, 'Confirm Administrative XP Removal', 'Yönetici XP Azaltma Onayı')}
        message={t(
          uiLang,
          `Are you sure you want to subtract ${Number(xpAmount || 0).toLocaleString(localeCode)} XP from this account?`,
          `Bu hesaptan ${Number(xpAmount || 0).toLocaleString(localeCode)} XP düşmek istediğinden emin misin?`,
        )}
        detail={t(
          uiLang,
          'Normal users never lose XP. This administrative correction will be permanently logged in the audit trail.',
          'Normal kullanıcılar hiçbir zaman XP kaybetmez. Bu yönetici düzeltmesi denetim günlüğüne kalıcı olarak kaydedilir.',
        )}
        confirmLabel={t(uiLang, 'Confirm Removal', 'Azaltmayı Onayla')}
        cancelLabel={t(uiLang, 'Cancel', 'İptal')}
        onCancel={() => setConfirmRemoveOpen(false)}
        onConfirm={handleConfirmRemoveXp}
      />

      <p className="flex items-center gap-1.5 text-[11px] opacity-60">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {t(
          uiLang,
          'All privileged operations are enforced via PostgreSQL SECURITY DEFINER RPCs and Row Level Security.',
          'Tüm yetkili işlemler PostgreSQL SECURITY DEFINER RPC ve Row Level Security ile sunucuda doğrulanır.',
        )}
      </p>
    </div>
  );
}
