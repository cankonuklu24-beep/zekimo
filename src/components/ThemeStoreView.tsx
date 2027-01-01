import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Crown, LayoutGrid, Lock, Palette, Plus, ShieldCheck, Sparkles, Unlock, X, Zap } from 'lucide-react';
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
import {
  getNextUnlockableWidget,
  getOrderedWidgetCatalog,
  isWidgetUnlocked,
  type DashboardWidgetId,
} from '../lib/widgetStore';
import { ThemeMiniPreview } from './ThemePreview';
import { WidgetMiniPreview } from './widgets/WidgetPreview';
import { LeagueEmblem } from './LeagueEmblem';

export type StoreSection = 'themes' | 'widgets';

interface ThemeStoreViewProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  unlockedThemeIds: VisualThemeId[];
  unlockedWidgetIds: DashboardWidgetId[];
  activeDashboardWidgets: DashboardWidgetId[];
  initialSection?: StoreSection;
  onToggleDashboardWidget: (id: DashboardWidgetId) => void;
  onStartStudying: () => void;
}

type StoreFilter = 'all' | 'unlocked' | 'locked';

export function ThemeStoreView({
  profile,
  uiLang,
  unlockedThemeIds,
  unlockedWidgetIds,
  activeDashboardWidgets,
  initialSection = 'themes',
  onToggleDashboardWidget,
  onStartStudying,
}: ThemeStoreViewProps) {
  const { settings, setVisualTheme } = useThemeCustomization();
  const [section, setSection] = useState<StoreSection>(initialSection);
  const [filter, setFilter] = useState<StoreFilter>('all');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const themeCatalog = useMemo(() => getOrderedThemeCatalog(), []);
  const widgetCatalog = useMemo(() => getOrderedWidgetCatalog(), []);

  const nextThemeUnlock = useMemo(
    () => getNextUnlockableTheme(profile.xp_total, unlockedThemeIds),
    [profile.xp_total, unlockedThemeIds],
  );
  const nextWidgetUnlock = useMemo(
    () => getNextUnlockableWidget(profile.xp_total, unlockedWidgetIds),
    [profile.xp_total, unlockedWidgetIds],
  );

  const localeCode = uiLang === 'tr' ? 'tr-TR' : 'en-US';
  const unlockedThemesCount = themeCatalog.filter((e) => isThemeUnlocked(e.theme.id, unlockedThemeIds)).length;
  const unlockedWidgetsCount = widgetCatalog.filter((e) => isWidgetUnlocked(e.widget.id, unlockedWidgetIds)).length;

  const filteredThemes = useMemo(() => {
    if (filter === 'unlocked') return themeCatalog.filter((e) => isThemeUnlocked(e.theme.id, unlockedThemeIds));
    if (filter === 'locked') return themeCatalog.filter((e) => !isThemeUnlocked(e.theme.id, unlockedThemeIds));
    return themeCatalog;
  }, [themeCatalog, filter, unlockedThemeIds]);

  const filteredWidgets = useMemo(() => {
    if (filter === 'unlocked') return widgetCatalog.filter((e) => isWidgetUnlocked(e.widget.id, unlockedWidgetIds));
    if (filter === 'locked') return widgetCatalog.filter((e) => !isWidgetUnlocked(e.widget.id, unlockedWidgetIds));
    return widgetCatalog;
  }, [widgetCatalog, filter, unlockedWidgetIds]);

  const handleActivateTheme = (themeId: VisualThemeId) => {
    if (!isThemeUnlocked(themeId, unlockedThemeIds)) return;
    if (settings.visualTheme === themeId) return;
    setVisualTheme(themeId);
    playSfx('good');
  };

  const isThemes = section === 'themes';
  const totalInSection = isThemes ? themeCatalog.length : widgetCatalog.length;
  const unlockedInSection = isThemes ? unlockedThemesCount : unlockedWidgetsCount;
  const lockedInSection = totalInSection - unlockedInSection;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black text-slate-900 sm:text-3xl dark:text-slate-100">
            <Sparkles className="h-6 w-6 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'XP Store', 'XP Mağazası')}
          </h1>
          <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
            {t(
              uiLang,
              'Earn XP by studying to permanently unlock visual themes and dashboard widgets.',
              'Çalışarak XP kazan; görsel temaları ve panel widget’larını kalıcı olarak aç.',
            )}
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t(uiLang, 'XP is never spent', 'XP asla harcanmaz')}
        </div>
      </div>

      {/* Dedicated Section Switcher: Themes vs Widgets */}
      <div className="va-inset inline-flex p-1" role="tablist" aria-label={t(uiLang, 'Store sections', 'Mağaza bölümleri')}>
        <button
          type="button"
          role="tab"
          aria-selected={isThemes}
          onClick={() => setSection('themes')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-extrabold va-radius-xs transition-colors cursor-pointer ${
            isThemes ? 'va-accent-bg' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <Palette className="h-4 w-4" aria-hidden="true" />
          {t(uiLang, 'Themes', 'Temalar')}
          <span className="text-xs opacity-80 tabular-nums">
            {unlockedThemesCount}/{themeCatalog.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isThemes}
          onClick={() => setSection('widgets')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-extrabold va-radius-xs transition-colors cursor-pointer ${
            !isThemes ? 'va-accent-bg' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          {t(uiLang, 'Widgets', 'Widget’lar')}
          <span className="text-xs opacity-80 tabular-nums">
            {unlockedWidgetsCount}/{widgetCatalog.length}
          </span>
        </button>
      </div>

      {/* Hero XP & Next Milestone Card */}
      <section className="va-card relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-25 blur-3xl"
          style={{
            background: isThemes
              ? nextThemeUnlock
                ? `radial-gradient(circle, ${nextThemeUnlock.entry.theme.defaultAccent}, transparent 70%)`
                : 'radial-gradient(circle, var(--va-accent), transparent 70%)'
              : nextWidgetUnlock
                ? `radial-gradient(circle, ${nextWidgetUnlock.entry.widget.accent}, transparent 70%)`
                : 'radial-gradient(circle, var(--va-accent), transparent 70%)',
          }}
        />

        <div className="relative z-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="va-xp-badge flex h-12 w-12 items-center justify-center">
                <Zap className="h-6 w-6" fill="currentColor" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-3xl font-black tracking-tight tabular-nums">
                    {profile.xp_total.toLocaleString(localeCode)} XP
                  </span>
                  <span className="va-inset inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-extrabold">
                    <LeagueEmblem tier={profile.league_tier} size={14} />
                    {t(uiLang, 'Lvl', 'Sv')} {profile.current_level} · {loc(LEAGUE_LABELS[profile.league_tier][uiLang])}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold opacity-65">
                  {isThemes
                    ? t(
                        uiLang,
                        `${unlockedThemesCount} of ${themeCatalog.length} themes permanently unlocked`,
                        `${themeCatalog.length} temadan ${unlockedThemesCount} tanesi kalıcı olarak açık`,
                      )
                    : t(
                        uiLang,
                        `${unlockedWidgetsCount} of ${widgetCatalog.length} widgets permanently unlocked`,
                        `${widgetCatalog.length} widget’tan ${unlockedWidgetsCount} tanesi kalıcı olarak açık`,
                      )}
                </p>
              </div>
            </div>

            {isThemes ? (
              nextThemeUnlock ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 va-accent-text" aria-hidden="true" />
                      {t(uiLang, 'Next unlock:', 'Sıradaki ödül:')}{' '}
                      <span className="va-accent-text">
                        {uiLang === 'tr' ? nextThemeUnlock.entry.theme.nameTr : loc(nextThemeUnlock.entry.theme.nameEn)}
                      </span>
                    </span>
                    <span className="va-xp-label tabular-nums">
                      {t(
                        uiLang,
                        `${nextThemeUnlock.xpRemaining.toLocaleString(localeCode)} XP to go`,
                        `${nextThemeUnlock.xpRemaining.toLocaleString(localeCode)} XP kaldı`,
                      )}
                    </span>
                  </div>
                  <div className="va-xp-track h-3.5 w-full overflow-hidden p-0.5">
                    <motion.div
                      className="va-xp-fill zekimo-shimmer-bar h-full"
                      initial={false}
                      animate={{ width: `${Math.max(nextThemeUnlock.progressPct, 4)}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold opacity-65 tabular-nums">
                    <span>{profile.xp_total.toLocaleString(localeCode)} XP</span>
                    <span>
                      {nextThemeUnlock.entry.xpRequired.toLocaleString(localeCode)} XP ({nextThemeUnlock.progressPct}%)
                    </span>
                  </div>
                </div>
              ) : (
                <div className="va-inset flex items-center gap-3 p-3.5">
                  <Crown className="h-6 w-6 shrink-0 va-accent-text" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-extrabold">
                      {t(uiLang, 'Master Collector — All themes unlocked!', 'Usta Koleksiyoncu — Tüm temalar açıldı!')}
                    </p>
                    <p className="text-xs font-semibold opacity-70">
                      {t(uiLang, 'Switch freely between any theme whenever you like.', 'İstediğin zaman tüm temalar arasında özgürce geçiş yapabilirsin.')}
                    </p>
                  </div>
                </div>
              )
            ) : nextWidgetUnlock ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 va-accent-text" aria-hidden="true" />
                    {t(uiLang, 'Next unlock:', 'Sıradaki ödül:')}{' '}
                    <span className="va-accent-text">
                      {uiLang === 'tr' ? nextWidgetUnlock.entry.widget.nameTr : loc(nextWidgetUnlock.entry.widget.nameEn)}
                    </span>
                  </span>
                  <span className="va-xp-label tabular-nums">
                    {t(
                      uiLang,
                      `${nextWidgetUnlock.xpRemaining.toLocaleString(localeCode)} XP to go`,
                      `${nextWidgetUnlock.xpRemaining.toLocaleString(localeCode)} XP kaldı`,
                    )}
                  </span>
                </div>
                <div className="va-xp-track h-3.5 w-full overflow-hidden p-0.5">
                  <motion.div
                    className="va-xp-fill zekimo-shimmer-bar h-full"
                    initial={false}
                    animate={{ width: `${Math.max(nextWidgetUnlock.progressPct, 4)}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-bold opacity-65 tabular-nums">
                  <span>{profile.xp_total.toLocaleString(localeCode)} XP</span>
                  <span>
                    {nextWidgetUnlock.entry.xpRequired.toLocaleString(localeCode)} XP ({nextWidgetUnlock.progressPct}%)
                  </span>
                </div>
              </div>
            ) : (
              <div className="va-inset flex items-center gap-3 p-3.5">
                <Crown className="h-6 w-6 shrink-0 va-accent-text" aria-hidden="true" />
                <div>
                  <p className="text-sm font-extrabold">
                    {t(uiLang, 'All widgets unlocked!', 'Tüm widget’lar açıldı!')}
                  </p>
                  <p className="text-xs font-semibold opacity-70">
                    {t(uiLang, 'Customize your dashboard with any combination of analytics widgets.', 'Panelini dilediğin analitik widget kombinasyonuyla özelleştir.')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Spotlight Preview */}
          {isThemes && nextThemeUnlock && (
            <div className="va-subcard flex flex-col gap-3 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="va-xp-label inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {t(uiLang, 'Up next', 'Sıradaki')}
                </span>
                <span className="text-xs font-black opacity-75 tabular-nums">
                  {nextThemeUnlock.entry.xpRequired.toLocaleString(localeCode)} XP
                </span>
              </div>
              <ThemeMiniPreview
                themeId={nextThemeUnlock.entry.theme.id}
                accentColor={nextThemeUnlock.entry.theme.defaultAccent}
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

          {!isThemes && nextWidgetUnlock && (
            <div className="va-subcard flex flex-col gap-3 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="va-xp-label inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {t(uiLang, 'Up next', 'Sıradaki')}
                </span>
                <span className="text-xs font-black opacity-75 tabular-nums">
                  {nextWidgetUnlock.entry.xpRequired.toLocaleString(localeCode)} XP
                </span>
              </div>
              <WidgetMiniPreview widgetId={nextWidgetUnlock.entry.widget.id} heightClass="h-28" />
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
        <div className="va-inset inline-flex p-1" role="tablist" aria-label={t(uiLang, 'Filter items', 'Öğeleri filtrele')}>
          {(
            [
              { id: 'all' as const, label: t(uiLang, 'All', 'Tümü'), count: totalInSection },
              { id: 'unlocked' as const, label: t(uiLang, 'Unlocked', 'Açık'), count: unlockedInSection },
              { id: 'locked' as const, label: t(uiLang, 'Locked', 'Kilitli'), count: lockedInSection },
            ]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold va-radius-xs transition-colors cursor-pointer ${
                filter === tab.id ? 'va-accent-bg' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <span>{tab.label}</span>
              <span className="opacity-75 tabular-nums">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION A: THEMES GRID */}
      {isThemes && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredThemes.map((entry) => {
            const { theme, xpRequired, isDefault } = entry;
            const unlocked = isThemeUnlocked(theme.id, unlockedThemeIds);
            const isActive = settings.visualTheme === theme.id;
            const isNext = nextThemeUnlock?.entry.theme.id === theme.id;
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
                  isActive ? 'va-selected-ring' : isNext ? 'ring-2 ring-[var(--va-accent)]/60' : ''
                }`}
              >
                <div className="space-y-3.5">
                  <div className="relative overflow-hidden rounded-xl">
                    <div className={unlocked ? '' : 'opacity-85 saturate-[0.85]'}>
                      <ThemeMiniPreview themeId={theme.id} accentColor={theme.defaultAccent} />
                    </div>
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white shadow-md">
                          <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                          {t(uiLang, 'Active', 'Aktif')}
                        </span>
                      ) : isNext ? (
                        <span className="va-accent-bg inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black shadow-md">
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

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-extrabold">{themeName}</h2>
                      {unlocked && !isDefault && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          <Unlock className="h-3 w-3" aria-hidden="true" />
                          {t(uiLang, 'Unlocked', 'Açık')}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-bold opacity-60">{themeTagline}</p>
                    <p className="mt-2 text-xs leading-relaxed opacity-80">{themeDesc}</p>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-slate-700/60">
                  {unlocked ? (
                    <button
                      type="button"
                      disabled={isActive}
                      onClick={() => handleActivateTheme(theme.id)}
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
                        <span className="opacity-65">
                          {profile.xp_total.toLocaleString(localeCode)} / {xpRequired.toLocaleString(localeCode)} XP
                        </span>
                        <span className="va-xp-label">
                          {t(uiLang, `${remaining.toLocaleString(localeCode)} XP left`, `${remaining.toLocaleString(localeCode)} XP kaldı`)}
                        </span>
                      </div>
                      <div className="va-xp-track h-2 w-full overflow-hidden">
                        <div className="va-xp-fill h-full transition-[width] duration-500" style={{ width: `${Math.max(pct, 3)}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* SECTION B: WIDGETS GRID */}
      {!isThemes && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWidgets.map((entry) => {
            const { widget, xpRequired, isDefault } = entry;
            const unlocked = isWidgetUnlocked(widget.id, unlockedWidgetIds);
            const onDashboard = activeDashboardWidgets.includes(widget.id);
            const isNext = nextWidgetUnlock?.entry.widget.id === widget.id;
            const name = uiLang === 'tr' ? widget.nameTr : loc(widget.nameEn);
            const tagline = uiLang === 'tr' ? widget.taglineTr : loc(widget.taglineEn);
            const desc = uiLang === 'tr' ? widget.descriptionTr : loc(widget.descriptionEn);
            const pct = xpRequired > 0 ? Math.min(100, Math.round((profile.xp_total / xpRequired) * 100)) : 100;
            const remaining = Math.max(0, xpRequired - profile.xp_total);

            return (
              <motion.article
                key={widget.id}
                layout
                className={`va-card flex flex-col justify-between p-4 transition-all ${
                  onDashboard ? 'va-selected-ring' : isNext ? 'ring-2 ring-[var(--va-accent)]/60' : ''
                }`}
              >
                <div className="space-y-3.5">
                  <div className="relative overflow-hidden rounded-xl">
                    <div className={unlocked ? '' : 'opacity-85 saturate-[0.85]'}>
                      <WidgetMiniPreview widgetId={widget.id} />
                    </div>
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      {onDashboard ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white shadow-md">
                          <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                          {t(uiLang, 'On dashboard', 'Panelde')}
                        </span>
                      ) : isNext ? (
                        <span className="va-accent-bg inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black shadow-md">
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

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-extrabold">{name}</h2>
                      {unlocked && !isDefault && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          <Unlock className="h-3 w-3" aria-hidden="true" />
                          {t(uiLang, 'Unlocked', 'Açık')}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-bold opacity-60">{tagline}</p>
                    <p className="mt-2 text-xs leading-relaxed opacity-80">{desc}</p>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-slate-700/60">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleDashboardWidget(widget.id);
                        playSfx('good');
                      }}
                      className={`inline-flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-black uppercase tracking-wide transition-all cursor-pointer ${
                        onDashboard ? 'va-btn-secondary' : 'va-btn-primary'
                      }`}
                    >
                      {onDashboard ? (
                        <>
                          <X className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                          {t(uiLang, 'Remove from dashboard', 'Panelden kaldır')}
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                          {t(uiLang, 'Add to dashboard', 'Panele ekle')}
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-extrabold tabular-nums">
                        <span className="opacity-65">
                          {profile.xp_total.toLocaleString(localeCode)} / {xpRequired.toLocaleString(localeCode)} XP
                        </span>
                        <span className="va-xp-label">
                          {t(uiLang, `${remaining.toLocaleString(localeCode)} XP left`, `${remaining.toLocaleString(localeCode)} XP kaldı`)}
                        </span>
                      </div>
                      <div className="va-xp-track h-2 w-full overflow-hidden">
                        <div className="va-xp-fill h-full transition-[width] duration-500" style={{ width: `${Math.max(pct, 3)}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
