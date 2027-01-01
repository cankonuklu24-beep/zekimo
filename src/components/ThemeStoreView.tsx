import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Crown, Lock, ShieldCheck, Sparkles, Unlock, Zap } from 'lucide-react';
import type { UiLanguage, UserProfile } from '../types/vocab';
import type { VisualThemeId } from '../lib/customization';
import { useThemeCustomization } from '../context/ThemeContext';
import { LEAGUE_LABELS, t } from '../lib/i18n';
import { loc } from '../lib/locale';
import { playSfx } from '../lib/sfx';
import {
  getNextUnlockableTheme,
  getOrderedThemeCatalog,
  isThemeUnlocked,
} from '../lib/themeStore';
import { ThemeMiniPreview } from './ThemePreview';
import { LeagueEmblem } from './LeagueEmblem';

interface ThemeStoreViewProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  unlockedThemeIds: VisualThemeId[];
  onStartStudying: () => void;
}

type StoreFilter = 'all' | 'unlocked' | 'locked';

export function ThemeStoreView({
  profile,
  uiLang,
  unlockedThemeIds,
  onStartStudying,
}: ThemeStoreViewProps) {
  const { settings, setVisualTheme } = useThemeCustomization();
  const [filter, setFilter] = useState<StoreFilter>('all');

  const catalog = useMemo(() => getOrderedThemeCatalog(), []);
  const nextUnlock = useMemo(
    () => getNextUnlockableTheme(profile.xp_total, unlockedThemeIds),
    [profile.xp_total, unlockedThemeIds],
  );

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const unlockedCount = catalog.filter((e) => isThemeUnlocked(e.theme.id, unlockedThemeIds)).length;
  const lockedCount = catalog.length - unlockedCount;

  const filteredCatalog = useMemo(() => {
    if (filter === 'unlocked') {
      return catalog.filter((e) => isThemeUnlocked(e.theme.id, unlockedThemeIds));
    }
    if (filter === 'locked') {
      return catalog.filter((e) => !isThemeUnlocked(e.theme.id, unlockedThemeIds));
    }
    return catalog;
  }, [catalog, filter, unlockedThemeIds]);

  const handleActivate = (themeId: VisualThemeId) => {
    if (!isThemeUnlocked(themeId, unlockedThemeIds)) return;
    if (settings.visualTheme === themeId) return;
    setVisualTheme(themeId);
    playSfx('good');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black text-slate-900 sm:text-3xl dark:text-slate-100">
            <Sparkles className="h-6 w-6 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Theme Store', 'Tema Mağazası')}
          </h1>
          <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
            {t(
              uiLang,
              'Earn XP by studying to permanently unlock new visual themes.',
              'Çalışarak XP kazan ve yeni görsel temaları kalıcı olarak aç.',
            )}
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t(uiLang, 'XP is never spent', 'XP asla harcanmaz')}
        </div>
      </div>

      {/* Hero XP & Next Milestone Card */}
      <section className="va-card relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-25 blur-3xl"
          style={{
            background: nextUnlock
              ? `radial-gradient(circle, ${nextUnlock.entry.theme.defaultAccent}, transparent 70%)`
              : 'radial-gradient(circle, #f59e0b, transparent 70%)',
          }}
        />

        <div className="relative z-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 text-white shadow-lg shadow-amber-500/25">
                <Zap className="h-6 w-6" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-black tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                    {profile.xp_total.toLocaleString(localeCode)} XP
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <LeagueEmblem tier={profile.league_tier} size={14} />
                    {t(uiLang, 'Lvl', 'Sv')} {profile.current_level} · {loc(LEAGUE_LABELS[profile.league_tier][uiLang])}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                  {t(
                    uiLang,
                    `${unlockedCount} of ${catalog.length} themes permanently unlocked`,
                    `${catalog.length} temadan ${unlockedCount} tanesi kalıcı olarak açık`,
                  )}
                </p>
              </div>
            </div>

            {nextUnlock ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
                  <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                    <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
                    {t(uiLang, 'Next unlock:', 'Sıradaki ödül:')}{' '}
                    <span className="va-accent-text">
                      {uiLang === 'tr' ? nextUnlock.entry.theme.nameTr : loc(nextUnlock.entry.theme.nameEn)}
                    </span>
                  </span>
                  <span className="text-amber-600 tabular-nums dark:text-amber-400">
                    {t(
                      uiLang,
                      `${nextUnlock.xpRemaining.toLocaleString(localeCode)} XP to go`,
                      `${nextUnlock.xpRemaining.toLocaleString(localeCode)} XP kaldı`,
                    )}
                  </span>
                </div>

                <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 dark:bg-slate-800">
                  <motion.div
                    className="zekimo-shimmer-bar h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500"
                    initial={false}
                    animate={{ width: `${Math.max(nextUnlock.progressPct, 4)}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-bold text-slate-500 tabular-nums dark:text-slate-400">
                  <span>{profile.xp_total.toLocaleString(localeCode)} XP</span>
                  <span>
                    {nextUnlock.entry.xpRequired.toLocaleString(localeCode)} XP ({nextUnlock.progressPct}%)
                  </span>
                </div>
              </div>
            ) : (
              <div className="va-inset flex items-center gap-3 p-3.5">
                <Crown className="h-6 w-6 shrink-0 text-amber-500" aria-hidden="true" />
                <div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {t(uiLang, 'Master Collector — All themes unlocked!', 'Usta Koleksiyoncu — Tüm temalar açıldı!')}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {t(
                      uiLang,
                      'Switch freely between any theme whenever you like.',
                      'İstediğin zaman tüm temalar arasında özgürce geçiş yapabilirsin.',
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* Milestone Track */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {catalog.map((entry) => {
                const unlocked = isThemeUnlocked(entry.theme.id, unlockedThemeIds);
                const isNext = nextUnlock?.entry.theme.id === entry.theme.id;
                const name = uiLang === 'tr' ? entry.theme.nameTr : loc(entry.theme.nameEn);
                return (
                  <span
                    key={entry.theme.id}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold tabular-nums transition-colors ${
                      unlocked
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : isNext
                          ? 'border border-amber-400/70 bg-amber-400/15 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {unlocked ? (
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                    ) : (
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    )}
                    <span>{name}</span>
                    {!entry.isDefault && (
                      <span className="opacity-75">· {entry.xpRequired.toLocaleString(localeCode)}</span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Right Spotlight Preview */}
          {nextUnlock && (
            <div className="va-subcard flex flex-col gap-3 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {t(uiLang, 'Up next', 'Sıradaki')}
                </span>
                <span className="text-xs font-black text-slate-600 tabular-nums dark:text-slate-300">
                  {nextUnlock.entry.xpRequired.toLocaleString(localeCode)} XP
                </span>
              </div>
              <ThemeMiniPreview
                themeId={nextUnlock.entry.theme.id}
                accentColor={nextUnlock.entry.theme.defaultAccent}
                heightClass="h-28"
              />
              <button
                type="button"
                onClick={onStartStudying}
                className="va-btn-primary inline-flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-black uppercase tracking-wide cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                {t(uiLang, 'Earn XP now', 'Şimdi XP kazan')}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="va-inset inline-flex p-1" role="tablist" aria-label={t(uiLang, 'Filter themes', 'Temaları filtrele')}>
          {(
            [
              { id: 'all' as const, label: t(uiLang, 'All', 'Tümü'), count: catalog.length },
              { id: 'unlocked' as const, label: t(uiLang, 'Unlocked', 'Açık'), count: unlockedCount },
              { id: 'locked' as const, label: t(uiLang, 'Locked', 'Kilitli'), count: lockedCount },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold va-radius-xs transition-colors cursor-pointer ${
                filter === tab.id ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>{tab.label}</span>
              <span className="opacity-75 tabular-nums">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Theme Cards Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredCatalog.map((entry) => {
          const { theme, xpRequired, isDefault } = entry;
          const unlocked = isThemeUnlocked(theme.id, unlockedThemeIds);
          const isActive = settings.visualTheme === theme.id;
          const isNext = nextUnlock?.entry.theme.id === theme.id;
          const themeName = uiLang === 'tr' ? theme.nameTr : loc(theme.nameEn);
          const themeTagline = uiLang === 'tr' ? theme.taglineTr : loc(theme.taglineEn);
          const themeDesc = uiLang === 'tr' ? theme.descriptionTr : loc(theme.descriptionEn);
          const pct = xpRequired > 0 ? Math.min(100, Math.round((profile.xp_total / xpRequired) * 100)) : 100;
          const remaining = Math.max(0, xpRequired - profile.xp_total);

          return (
            <motion.article
              key={theme.id}
              layout
              className={`va-card flex flex-col justify-between p-4 transition-all ${
                isActive
                  ? 'va-selected-ring'
                  : isNext
                    ? 'ring-2 ring-amber-400/70'
                    : ''
              }`}
            >
              <div className="space-y-3.5">
                {/* Preview with status badges */}
                <div className="relative overflow-hidden rounded-xl">
                  <div className={unlocked ? '' : 'opacity-85 saturate-[0.85]'}>
                    <ThemeMiniPreview themeId={theme.id} accentColor={theme.defaultAccent} />
                  </div>

                  {/* Top-left badge */}
                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white shadow-md">
                        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                        {t(uiLang, 'Active', 'Aktif')}
                      </span>
                    ) : isNext ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-1 text-[11px] font-black text-white shadow-md">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Next unlock', 'Sıradaki')}
                      </span>
                    ) : !unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Locked', 'Kilitli')}
                      </span>
                    ) : null}
                  </div>

                  {/* Top-right XP badge */}
                  <div className="absolute right-2.5 top-2.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-black text-amber-300 tabular-nums backdrop-blur-md">
                      {isDefault ? (
                        t(uiLang, 'Default', 'Varsayılan')
                      ) : (
                        <>
                          <Zap className="h-3 w-3" fill="currentColor" aria-hidden="true" />
                          {xpRequired.toLocaleString(localeCode)} XP
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Title, Tagline, Description */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">
                      {themeName}
                    </h2>
                    {unlocked && !isDefault && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Unlocked', 'Açık')}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-slate-500 dark:text-slate-400">{themeTagline}</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{themeDesc}</p>
                </div>
              </div>

              {/* Footer: Progress or Activate */}
              <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                {unlocked ? (
                  <button
                    type="button"
                    disabled={isActive}
                    onClick={() => handleActivate(theme.id)}
                    className={`inline-flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-black uppercase tracking-wide transition-all ${
                      isActive
                        ? 'va-inset text-emerald-700 dark:text-emerald-300 cursor-default'
                        : 'va-btn-primary cursor-pointer'
                    }`}
                  >
                    {isActive ? (
                      <>
                        <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                        {t(uiLang, 'Currently active', 'Şu an aktif')}
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Activate theme', 'Temayı kullan')}
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-extrabold tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        {profile.xp_total.toLocaleString(localeCode)} / {xpRequired.toLocaleString(localeCode)} XP
                      </span>
                      <span className="text-amber-600 dark:text-amber-400">
                        {t(uiLang, `${remaining.toLocaleString(localeCode)} XP left`, `${remaining.toLocaleString(localeCode)} XP kaldı`)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-[width] duration-500"
                        style={{ width: `${Math.max(pct, 3)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
