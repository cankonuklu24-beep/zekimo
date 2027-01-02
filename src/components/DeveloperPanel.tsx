import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Crown,
  Gift,
  History,
  MinusCircle,
  Pencil,
  PlusCircle,
  Power,
  RefreshCw,
  ScrollText,
  Search,
  Share2,
  ShieldAlert,
  Terminal,
  Unlock,
} from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { REWARD_ROAD_MILESTONES } from '../lib/rewardRoad';
import {
  devCreateRedeemCode,
  devGrantXp,
  devManageMaxXpCode,
  devRemoveXp,
  devUnlockReward,
  devUpdateRedeemCode,
  fetchDevDashboardData,
  redeemMaxXpDeveloperCode,
  translateProgressionError,
  type DevDashboardData,
  type DevRedeemCodeRow,
} from '../lib/progressionApi';
import {
  resetDevSandbox,
  sandboxCreateCode,
  sandboxGetDashboard,
  sandboxGrantXp,
  sandboxManageMaxXp,
  sandboxRedeemMaxXp,
  sandboxRemoveXp,
  sandboxUnlockReward,
  sandboxUpdateCode,
} from '../lib/devOverride';
import { ConfirmDialog } from './ConfirmDialog';

interface DeveloperPanelProps {
  uiLang: UiLanguage;
  currentUserId: string;
  localXp: number;
  sandboxMode?: boolean;
  onSelfProgressionUpdated: (newXp: number | null, manualUnlocks?: string[]) => void;
}

/**
 * Separate Server-Authorized Developer Administration Panel.
 * In production, only reachable via server-verified `public.is_developer()`.
 * When `sandboxMode` is active (explicitly enabled dev environment without auth),
 * operates strictly on isolated local sandbox storage — never touching real Supabase data.
 */
export function DeveloperPanel({
  uiLang,
  currentUserId,
  localXp,
  sandboxMode = false,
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

  // MAX XP Developer Code inputs & management
  const [maxXpInput, setMaxXpInput] = useState('');
  const [rotateMaxXpCode, setRotateMaxXpCode] = useState('');
  const [maxXpTargetValue, setMaxXpTargetValue] = useState('10000');

  // Shareable Redeem Code generator
  const [customCode, setCustomCode] = useState('');
  const [codeXp, setCodeXp] = useState('250');
  const [codeMaxUses, setCodeMaxUses] = useState('100');
  const [codeSinglePerUser, setCodeSinglePerUser] = useState(true);
  const [codeExpiresAt, setCodeExpiresAt] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Inline code editor
  const [editingCode, setEditingCode] = useState<DevRedeemCodeRow | null>(null);
  const [editXp, setEditXp] = useState('');
  const [editMaxUses, setEditMaxUses] = useState('');
  const [editExpires, setEditExpires] = useState('');

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';

  const loadData = useCallback(
    async (uid?: string) => {
      setLoading(true);
      try {
        const res = sandboxMode
          ? sandboxGetDashboard(localXp)
          : await fetchDevDashboardData(uid ?? targetUserId);
        setData(res);
        if (res.max_xp_code?.max_xp) {
          setMaxXpTargetValue(String(res.max_xp_code.max_xp));
        }
      } catch (err) {
        setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
      } finally {
        setLoading(false);
      }
    },
    [targetUserId, uiLang, sandboxMode, localXp],
  );

  useEffect(() => {
    void loadData(currentUserId);
  }, [currentUserId, loadData]);

  const handleGrantXp = async () => {
    const amount = Number(xpAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setMsg(null);
    try {
      const res = sandboxMode
        ? sandboxGrantXp(amount, xpReason || 'Dev sandbox grant', localXp)
        : await devGrantXp(targetUserId, amount, xpReason || 'Admin XP grant');
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `Granted +${amount.toLocaleString(localeCode)} XP (lifetime XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
          `+${amount.toLocaleString(localeCode)} XP eklendi (toplam XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
        ),
      });
      if (sandboxMode || res.user_id === currentUserId) {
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
      const res = sandboxMode
        ? sandboxRemoveXp(amount, xpReason || 'Dev sandbox adjustment', localXp)
        : await devRemoveXp(targetUserId, amount, xpReason || 'Admin XP adjustment', true);
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `Adjusted XP by -${amount.toLocaleString(localeCode)} (lifetime XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
          `XP -${amount.toLocaleString(localeCode)} olarak düzeltildi (toplam XP: ${res.lifetime_xp.toLocaleString(localeCode)}).`,
        ),
      });
      if (sandboxMode || res.user_id === currentUserId) {
        onSelfProgressionUpdated(res.lifetime_xp);
      }
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    } finally {
      setConfirmRemoveOpen(false);
    }
  };

  const handleRedeemMaxXp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maxXpInput.trim()) return;
    setMsg(null);
    try {
      const allIds = REWARD_ROAD_MILESTONES.map((m) => m.id);
      const res = sandboxMode
        ? sandboxRedeemMaxXp(maxXpInput.trim(), allIds)
        : await redeemMaxXpDeveloperCode(maxXpInput.trim(), allIds);
      setMaxXpInput('');
      onSelfProgressionUpdated(res.lifetime_xp, res.manual_reward_unlocks);
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `MAX XP applied! Account set to ${res.lifetime_xp.toLocaleString(localeCode)} XP and all Reward Road themes, avatars, wallpapers & widgets unlocked.`,
          `MAX XP uygulandı! Hesabın ${res.lifetime_xp.toLocaleString(localeCode)} XP seviyesine çıkarıldı ve Ödül Yolundaki tüm temalar, avatarlar, duvar kağıtları ve widget’lar açıldı.`,
        ),
      });
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  const handleManageMaxXp = async (enabled: boolean) => {
    setMsg(null);
    try {
      const targetMax = Math.max(10000, Number(maxXpTargetValue) || 10000);
      const res = sandboxMode
        ? sandboxManageMaxXp(enabled, targetMax, rotateMaxXpCode.trim() || undefined)
        : await devManageMaxXpCode({
            enabled,
            maxXp: targetMax,
            newCode: rotateMaxXpCode.trim() || undefined,
          });
      setRotateMaxXpCode('');
      setMsg({
        kind: 'ok',
        text: res.rotated
          ? t(uiLang, 'MAX XP developer code updated & rotated.', 'MAX XP geliştirici kodu güncellendi ve yenilendi.')
          : t(
              uiLang,
              `MAX XP code is now ${res.enabled ? 'ENABLED' : 'DISABLED'} (${res.max_xp.toLocaleString(localeCode)} XP).`,
              `MAX XP kodu artık ${res.enabled ? 'AKTİF' : 'PASİF'} (${res.max_xp.toLocaleString(localeCode)} XP).`,
            ),
      });
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  const handleUnlockReward = async () => {
    if (!selectedRewardId) return;
    setMsg(null);
    try {
      const res = sandboxMode
        ? sandboxUnlockReward(selectedRewardId, rewardReason || 'Dev sandbox unlock')
        : await devUnlockReward(targetUserId, selectedRewardId, rewardReason || 'Admin unlock');
      setMsg({
        kind: 'ok',
        text: t(uiLang, `Unlocked reward ${selectedRewardId}.`, `${selectedRewardId} ödülü açıldı.`),
      });
      if (sandboxMode || res.user_id === currentUserId) {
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
      const payload = {
        customCode: customCode.trim() || undefined,
        xpReward: xpVal,
        maxUses: maxUsesVal,
        expiresAt: expiresIso,
        singleUsePerUser: codeSinglePerUser,
      };
      const created = sandboxMode
        ? sandboxCreateCode(payload)
        : await devCreateRedeemCode(payload);
      setGeneratedCode(created.code);
      setCustomCode('');
      setMsg({
        kind: 'ok',
        text: t(
          uiLang,
          `Created shareable XP code "${created.code}" (+${created.xp_reward} XP). Ready to copy & share!`,
          `"${created.code}" (+${created.xp_reward} XP) paylaşılabilir kodu oluşturuldu. Kopyalayıp paylaşabilirsin!`,
        ),
      });
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  const handleSaveEditedCode = async () => {
    if (!editingCode) return;
    setMsg(null);
    try {
      const payload = {
        codeId: editingCode.id,
        xpReward: Number(editXp) > 0 ? Math.round(Number(editXp)) : undefined,
        maxUses: editMaxUses.trim() === '' ? null : Math.max(1, Math.round(Number(editMaxUses))),
        clearMaxUses: editMaxUses.trim() === '',
        expiresAt: editExpires ? new Date(editExpires).toISOString() : null,
        clearExpiresAt: editExpires === '',
      };
      if (sandboxMode) sandboxUpdateCode(payload);
      else await devUpdateRedeemCode(payload);
      setEditingCode(null);
      setMsg({ kind: 'ok', text: t(uiLang, 'Redeem code updated.', 'Ödül kodu güncellendi.') });
      await loadData(targetUserId);
    } catch (err) {
      setMsg({ kind: 'err', text: translateProgressionError(err, uiLang) });
    }
  };

  const copyShareText = (rawCode: string, xpVal: number) => {
    const text = `${rawCode}`;
    void navigator.clipboard?.writeText(text);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
    setMsg({
      kind: 'ok',
      text: t(
        uiLang,
        `Copied "${rawCode}" (+${xpVal} XP) to clipboard.`,
        `"${rawCode}" (+${xpVal} XP) panoya kopyalandı.`,
      ),
    });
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
              <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-black">
                {t(uiLang, 'Developer Panel', 'Geliştirici Paneli')}
                {sandboxMode && (
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    {t(uiLang, 'Isolated Dev Sandbox', 'İzole Geliştirme Test Modu')}
                  </span>
                )}
              </h2>
              <p className="text-xs opacity-75">
                {sandboxMode
                  ? t(
                      uiLang,
                      'Temporary dev-only sandbox (disabled in production). Uses isolated local mock data; production backend & RLS are untouched. Sandbox MAX XP code: DEV-MAX-XP.',
                      'Geçici geliştirme test ortamı (üretimde kapalı). İzole yerel test verisi kullanır; üretim veritabanına ve RLS kurallarına dokunmaz. Test MAX XP kodu: DEV-MAX-XP.',
                    )
                  : t(
                      uiLang,
                      'Server-verified administrative console. Every privileged operation is logged.',
                      'Sunucu yetkili yönetim konsolu. Tüm yetkili işlemler denetim günlüğüne kaydedilir.',
                    )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {sandboxMode && (
              <button
                type="button"
                onClick={() => {
                  resetDevSandbox();
                  void loadData(targetUserId);
                  setMsg({
                    kind: 'ok',
                    text: t(uiLang, 'Isolated dev sandbox reset to initial sample data.', 'Test ortamı varsayılan örneklere sıfırlandı.'),
                  });
                }}
                className="va-btn-secondary px-3 py-1.5 text-xs font-extrabold cursor-pointer"
              >
                {t(uiLang, 'Reset Sandbox', 'Test Verisini Sıfırla')}
              </button>
            )}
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

      {/* SPECIAL MAX XP DEVELOPER CODE */}
      <section className="va-card space-y-4 border-amber-500/35 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <h3 className="font-display text-sm font-black uppercase tracking-wider">
              {t(uiLang, 'MAX XP Developer Code', 'MAX XP Geliştirici Kodu')}
            </h3>
          </div>
          {data && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                data.max_xp_code.enabled && data.max_xp_code.configured
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-500/15 opacity-75'
              }`}
            >
              {!data.max_xp_code.configured
                ? t(uiLang, 'Not configured yet', 'Henüz tanımlanmadı')
                : data.max_xp_code.enabled
                  ? `${t(uiLang, 'Active', 'Aktif')} · ${data.max_xp_code.max_xp.toLocaleString(localeCode)} XP`
                  : t(uiLang, 'Disabled', 'Pasif')}
            </span>
          )}
        </div>

        <form onSubmit={(e) => void handleRedeemMaxXp(e)} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            value={maxXpInput}
            onChange={(e) => setMaxXpInput(e.target.value)}
            placeholder={t(uiLang, 'Enter private MAX XP developer code', 'Özel MAX XP geliştirici kodunu gir')}
            autoComplete="off"
            className="va-input flex-1 px-3 py-2 font-mono text-xs"
          />
          <button
            type="submit"
            disabled={!maxXpInput.trim()}
            className="va-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold disabled:opacity-45 cursor-pointer"
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            {t(uiLang, 'Unlock Max XP & All Rewards', 'Max XP ve Tüm Ödülleri Aç')}
          </button>
        </form>

        {/* Manage MAX XP code status / rotation */}
        <div className="va-inset grid gap-2.5 p-3 sm:grid-cols-[120px_minmax(0,1fr)_auto_auto]">
          <input
            type="number"
            min={10000}
            max={500000}
            value={maxXpTargetValue}
            onChange={(e) => setMaxXpTargetValue(e.target.value)}
            aria-label={t(uiLang, 'Max XP threshold', 'Maksimum XP seviyesi')}
            className="va-input px-2.5 py-1.5 font-mono text-xs font-bold"
          />
          <input
            type="password"
            value={rotateMaxXpCode}
            onChange={(e) => setRotateMaxXpCode(e.target.value)}
            placeholder={t(uiLang, 'Optional: set/rotate MAX XP secret code', 'İsteğe bağlı: yeni MAX XP kodu belirle')}
            autoComplete="off"
            className="va-input px-2.5 py-1.5 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => void handleManageMaxXp(true)}
            className="va-btn-secondary px-3 py-1.5 text-xs font-extrabold cursor-pointer"
          >
            {t(uiLang, 'Save / Enable', 'Kaydet / Aç')}
          </button>
          <button
            type="button"
            onClick={() => void handleManageMaxXp(false)}
            className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-xs font-extrabold text-rose-700 dark:text-rose-300 cursor-pointer"
          >
            {t(uiLang, 'Disable', 'Pasif Yap')}
          </button>
        </div>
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

        <div className="va-inset grid gap-3 p-3.5 sm:grid-cols-3">
          <div>
            <span className="text-[11px] font-bold uppercase opacity-60">
              {t(uiLang, 'Current Local XP', 'Mevcut Yerel XP')}
            </span>
            <p className="font-display text-xl font-black tabular-nums">
              {localXp.toLocaleString(localeCode)} XP
            </p>
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase opacity-60">
              {t(uiLang, 'Server Lifetime XP', 'Sunucu Toplam XP')}
            </span>
            <p className="font-display text-xl font-black tabular-nums">
              {(data?.inspected.lifetime_xp ?? 0).toLocaleString(localeCode)} XP
            </p>
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase opacity-60">
              {t(uiLang, 'Manual Unlocks', 'Manuel Açılanlar')}
            </span>
            <p className="mt-1 font-mono text-xs font-bold">
              {data?.inspected.manual_reward_unlocks.length ?? 0}{' '}
              {t(uiLang, 'milestones', 'ödül')}
            </p>
          </div>
        </div>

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
            {t(uiLang, 'Adjust / Remove XP', 'XP Düzelt / Azalt')}
          </button>
        </div>

        {/* Manual Reward Unlock */}
        <div className="border-t border-slate-200/60 pt-4 dark:border-slate-700/60">
          <label className="text-xs font-extrabold opacity-80">
            {t(uiLang, 'Unlock specific reward for testing', 'Test amaçlı belirli bir ödülü aç')}
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedRewardId}
              onChange={(e) => setSelectedRewardId(e.target.value)}
              className="va-widget-select flex-1 py-2 text-xs"
            >
              {REWARD_ROAD_MILESTONES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.xpRequired} XP · {uiLang === 'tr' ? m.titleTr : m.titleEn}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={rewardReason}
              onChange={(e) => setRewardReason(e.target.value)}
              placeholder={t(uiLang, 'Reason', 'Sebep')}
              className="va-input sm:w-40 px-3 py-2 text-xs"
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

      {/* Shareable Community Redeem Code Manager */}
      <section className="va-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-wider opacity-80">
            <Gift className="h-4 w-4 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Shareable Campaign Redeem Codes', 'Paylaşılabilir Kampanya XP Kodları')}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {[
              { c: 'ZEKIMO100', xp: '100' },
              { c: 'WELCOME250', xp: '250' },
              { c: 'COMMUNITY500', xp: '500' },
              { c: 'SPECIAL1000', xp: '1000' },
            ].map((p) => (
              <button
                key={p.c}
                type="button"
                onClick={() => {
                  setCustomCode(p.c);
                  setCodeXp(p.xp);
                }}
                className="va-inset px-2 py-0.5 font-mono text-[10px] font-bold hover:border-[var(--va-accent)] cursor-pointer"
              >
                {p.c}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={(e) => void handleCreateCode(e)} className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            value={customCode}
            onChange={(e) => setCustomCode(e.target.value)}
            placeholder={t(uiLang, 'Code (blank = random)', 'Kod (boş = rastgele)')}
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
            placeholder={t(uiLang, 'Total limit (blank = ∞)', 'Toplam limit (boş = ∞)')}
            className="va-input px-3 py-2 text-xs"
          />
          <input
            type="datetime-local"
            value={codeExpiresAt}
            onChange={(e) => setCodeExpiresAt(e.target.value)}
            className="va-input px-3 py-2 text-xs"
          />

          <label className="flex items-center gap-2 text-xs font-bold sm:col-span-2 cursor-pointer">
            <input
              type="checkbox"
              checked={codeSinglePerUser}
              onChange={(e) => setCodeSinglePerUser(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--va-accent)]"
            />
            {t(uiLang, 'Single use per user', 'Kullanıcı başına tek kullanım')}
          </label>

          <button
            type="submit"
            className="va-btn-primary sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {t(uiLang, 'Create Shareable Code', 'Paylaşılabilir Kod Oluştur')}
          </button>
        </form>

        {generatedCode && (
          <div className="va-inset flex flex-wrap items-center justify-between gap-2 border border-emerald-400/50 p-3">
            <span className="font-mono text-sm font-black tracking-wider">{generatedCode}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyShareText(generatedCode, Number(codeXp))}
                className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                {copiedCode ? t(uiLang, 'Copied', 'Kopyalandı') : t(uiLang, 'Copy', 'Kopyala')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const shareMsg = `Zekimo XP Code: ${generatedCode} (+${codeXp} XP) — Redeem in Settings!`;
                  void navigator.clipboard?.writeText(shareMsg);
                  setMsg({ kind: 'ok', text: t(uiLang, 'Share message copied to clipboard!', 'Paylaşım metni panoya kopyalandı!') });
                }}
                className="va-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Copy Share Post', 'Paylaşım Metni Kopyala')}
              </button>
            </div>
          </div>
        )}

        {/* Inline Edit Drawer */}
        {editingCode && (
          <div className="va-inset space-y-2.5 border border-[var(--va-accent)] p-3.5">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>
                {t(uiLang, 'Edit code:', 'Kodu düzenle:')} <span className="font-mono">{editingCode.code_preview}</span>
              </span>
              <button
                type="button"
                onClick={() => setEditingCode(null)}
                className="text-xs underline cursor-pointer"
              >
                {t(uiLang, 'Cancel', 'İptal')}
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="number"
                min={1}
                value={editXp}
                onChange={(e) => setEditXp(e.target.value)}
                placeholder="XP"
                className="va-input px-2.5 py-1.5 text-xs font-bold"
              />
              <input
                type="number"
                min={1}
                value={editMaxUses}
                onChange={(e) => setEditMaxUses(e.target.value)}
                placeholder={t(uiLang, 'Limit (blank = ∞)', 'Limit (boş = ∞)')}
                className="va-input px-2.5 py-1.5 text-xs"
              />
              <input
                type="datetime-local"
                value={editExpires}
                onChange={(e) => setEditExpires(e.target.value)}
                className="va-input px-2.5 py-1.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSaveEditedCode()}
              className="va-btn-primary px-4 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              {t(uiLang, 'Save Changes', 'Değişiklikleri Kaydet')}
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
                  <th className="py-2 text-right">{t(uiLang, 'Actions', 'İşlemler')}</th>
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
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyShareText(c.code_preview, c.xp_reward)}
                          title={t(uiLang, 'Copy code', 'Kopyala')}
                          className="opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCode(c);
                            setEditXp(String(c.xp_reward));
                            setEditMaxUses(c.max_uses !== null ? String(c.max_uses) : '');
                            setEditExpires(c.expires_at ? c.expires_at.slice(0, 16) : '');
                          }}
                          title={t(uiLang, 'Edit code', 'Düzenle')}
                          className="opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (sandboxMode) sandboxUpdateCode({ codeId: c.id, active: !c.active });
                            else await devUpdateRedeemCode({ codeId: c.id, active: !c.active });
                            await loadData(targetUserId);
                          }}
                          className={`inline-flex items-center gap-1 font-bold hover:underline cursor-pointer ${
                            c.active ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          <Power className="h-3 w-3" aria-hidden="true" />
                          {c.active ? t(uiLang, 'Disable', 'Pasifleştir') : t(uiLang, 'Enable', 'Aktifleştir')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Redemption History */}
      {data && (
        <section className="va-card space-y-3 p-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-wider opacity-80">
            <History className="h-4 w-4 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Global Redemption History', 'Kod Kullanım Geçmişi')}
          </h3>
          {data.redemptions.length === 0 ? (
            <p className="text-xs opacity-65">{t(uiLang, 'No code redemptions yet.', 'Henüz kod kullanımı yok.')}</p>
          ) : (
            <ul className="max-h-48 space-y-1.5 overflow-y-auto text-[11px]">
              {data.redemptions.map((r) => (
                <li key={r.id} className="va-inset flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div>
                    <span className="font-mono font-extrabold">{r.code_preview}</span>
                    <span className="ml-2 font-bold text-emerald-600 dark:text-emerald-400">+{r.xp_awarded} XP</span>
                    {r.user_id && <span className="ml-2 font-mono opacity-55">{r.user_id.slice(0, 8)}…</span>}
                  </div>
                  <span className="opacity-55 tabular-nums">
                    {new Date(r.redeemed_at).toLocaleString(localeCode)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Audit Log */}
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
          'This administrative adjustment will be permanently recorded in the audit log.',
          'Bu yönetici düzeltmesi denetim günlüğüne kalıcı olarak kaydedilir.',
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
