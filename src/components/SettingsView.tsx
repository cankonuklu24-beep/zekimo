import { playSfx } from '../lib/sfx';
import { isNativeApp } from '../lib/native';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Image as ImageIcon,
  ImagePlus,
  Languages,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  Snowflake,
  Sparkles,
  Sun,
  Target,
  Terminal,
  Trash2,
  Type,
  UserRound,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import type { DailyGoalOption, ThemeMode, UiLanguage } from '../types/vocab';
import { Download as InstallIcon, FileText, MessageSquare, ShieldCheck, Sparkles as SparkIcon } from 'lucide-react';
import { usePwaInstall } from '../lib/pwa';
import { t } from '../lib/i18n';
import {
  ACCENT_SWATCHES,
  BACKGROUND_PRESETS,
  FONT_OPTIONS,
  FONT_SAMPLE_SENTENCE,
  getThemeMeta,
  validateBackgroundImageFile,
  VISUAL_THEMES,
  type VisualThemeId,
} from '../lib/customization';
import { useThemeCustomization } from '../context/ThemeContext';
import { setImmersiveMode, setPref, usePrefs } from '../lib/prefs';
import { isThemeUnlocked } from '../lib/themeStore';
import { AVATAR_CATALOG, getWallpapersForTheme } from '../lib/cosmetics';
import { getXpRequirementForWallpaper } from '../lib/rewardRoad';
import {
  activateDeveloperAccess,
  translateProgressionError,
  type CodeRedemptionRecord,
} from '../lib/progressionApi';
import {
  isDevOverrideEnvironment,
  loadDevModeOverride,
  saveDevModeOverride,
} from '../lib/devOverride';
import { ThemeMiniPreview } from './ThemePreview';
import { RedeemCodePanel } from './RedeemCodePanel';
import { DeveloperPanel } from './DeveloperPanel';

interface SettingsViewProps {
  uiLang: UiLanguage;
  darkMode: ThemeMode;
  onChangeDarkMode: (mode: ThemeMode) => void;
  onBackToApp: () => void;
  dailyGoal: DailyGoalOption;
  onChangeDailyGoal: (goal: DailyGoalOption) => void;
  onChangeUiLang: (lang: UiLanguage) => void;
  onOpenAccount: () => void;
  onOpenFeedback: () => void;
  /** Shown only to moderators and admins */
  onOpenModeration?: () => void;
  /** Unlocked theme IDs from XP progression */
  unlockedThemeIds?: VisualThemeId[];
  unlockedAvatarIds?: string[];
  unlockedWallpaperIds?: string[];
  selectedAvatarId?: string | null;
  onSelectAvatar?: (avatarId: string | null) => void;
  xpTotal?: number;
  onOpenThemeStore?: () => void;
  /** Free or Premium, and AI decks left (signed-in users) */
  planLabel?: string | null;
  /** Normal-user Redeem Code & separate hidden Developer Mode props */
  signedIn?: boolean;
  isDeveloper?: boolean;
  serverUserId?: string | null;
  redemptions?: CodeRedemptionRecord[];
  onRedeemXpAwarded?: (awarded: number, serverLifetimeXp: number) => void;
  onDeveloperActivated?: () => void;
  onRefreshServerState?: () => Promise<void>;
  onDevSelfProgressionUpdated?: (newXp: number | null, manualUnlocks?: string[]) => void;
}

export function SettingsView({
  uiLang,
  darkMode,
  onChangeDarkMode,
  onBackToApp,
  dailyGoal,
  onChangeDailyGoal,
  onChangeUiLang,
  onOpenAccount,
  onOpenFeedback,
  onOpenModeration,
  unlockedThemeIds,
  unlockedAvatarIds = [],
  unlockedWallpaperIds = [],
  selectedAvatarId = null,
  onSelectAvatar,
  xpTotal = 0,
  onOpenThemeStore,
  planLabel,
  signedIn = false,
  isDeveloper = false,
  serverUserId = null,
  redemptions = [],
  onRedeemXpAwarded,
  onDeveloperActivated,
  onRefreshServerState,
  onDevSelfProgressionUpdated,
}: SettingsViewProps) {
  const prefs = usePrefs();
  const pwa = usePwaInstall();
  const [installHelp, setInstallHelp] = useState(false);
  const {
    settings,
    colorMode,
    themeDefaultFont,
    isFontOverridden,
    customBackgroundUrl,
    customBackgroundMeta,
    systemReducedMotion,
    setColorMode,
    setVisualTheme,
    setFontFamily,
    restoreThemeDefaultFont,
    setAccentColor,
    setGlassOpacity,
    setBlurIntensity,
    setGlowIntensity,
    setBorderRadius,
    setAnimationsEnabled,
    setBackgroundPreset,
    setThemeWallpaper,
    setCustomBackgroundFraming,
    uploadCustomBackground,
    removeCustomBackground,
    resetToDefaults,
  } = useThemeCustomization();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [stagedUpload, setStagedUpload] = useState<{
    file: File;
    previewUrl: string;
    posX: number;
    posY: number;
    zoom: number;
    dim: number;
  } | null>(null);
  const [previewInputValue, setPreviewInputValue] = useState('el corazón');
  const [resetFeedback, setResetFeedback] = useState(false);
  const [devCodeInput, setDevCodeInput] = useState('');
  const [devBusy, setDevBusy] = useState(false);
  const [devStatus, setDevStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [devPanelOpen, setDevPanelOpen] = useState(false);
  const devOverrideAllowed = isDevOverrideEnvironment();
  const [devOverrideOn, setDevOverrideOn] = useState<boolean>(() => loadDevModeOverride());

  const handleToggleDevOverride = () => {
    if (!devOverrideAllowed) return;
    const next = saveDevModeOverride(!devOverrideOn);
    setDevOverrideOn(next);
    if (next) setDevPanelOpen(true);
  };

  const handleActivateDeveloper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devCodeInput.trim() || devBusy) return;
    setDevBusy(true);
    setDevStatus(null);
    try {
      await activateDeveloperAccess(devCodeInput.trim());
      setDevCodeInput('');
      setDevStatus({
        kind: 'ok',
        msg: t(
          uiLang,
          'Developer authorization verified on server. Developer Panel unlocked.',
          'Geliştirici yetkisi sunucuda doğrulandı. Geliştirici Paneli açıldı.',
        ),
      });
      onDeveloperActivated?.();
      setDevPanelOpen(true);
      await onRefreshServerState?.();
    } catch (err) {
      setDevStatus({ kind: 'err', msg: translateProgressionError(err, uiLang) });
    } finally {
      setDevBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      if (stagedUpload?.previewUrl) URL.revokeObjectURL(stagedUpload.previewUrl);
    };
  }, [stagedUpload]);

  const activeMode = colorMode ?? darkMode;
  const activeThemeMeta = getThemeMeta(settings.visualTheme);
  const selectedFontMeta =
    FONT_OPTIONS.find((f) => f.id === settings.fontFamily) ?? FONT_OPTIONS[0];
  const themeDefaultFontMeta =
    FONT_OPTIONS.find((f) => f.id === themeDefaultFont) ?? FONT_OPTIONS[0];

  const handleSetMode = (mode: ThemeMode) => {
    setColorMode(mode);
    onChangeDarkMode(mode);
  };

  const handleBackgroundFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadStatus(null);
    const check = validateBackgroundImageFile(file);
    if (check.ok === false) {
      setUploadStatus({
        type: 'err',
        msg:
          check.reason === 'type'
            ? t(
                uiLang,
                'Unsupported image format. Please choose JPG, PNG, WebP, GIF, or AVIF.',
                'Desteklenmeyen resim biçimi. Lütfen JPG, PNG, WebP, GIF veya AVIF seçin.',
              )
            : t(
                uiLang,
                'Image is too large. Maximum supported file size is 8 MB.',
                'Resim dosyası çok büyük. En fazla 8 MB yüklenebilir.',
              ),
      });
      return;
    }
    if (stagedUpload?.previewUrl) URL.revokeObjectURL(stagedUpload.previewUrl);
    const previewUrl = URL.createObjectURL(file);
    setStagedUpload({
      file,
      previewUrl,
      posX: settings.customBgPosX ?? 50,
      posY: settings.customBgPosY ?? 50,
      zoom: settings.customBgZoom ?? 100,
      dim: settings.customBgDim ?? 28,
    });
  };

  const handleApplyStagedUpload = async () => {
    if (!stagedUpload) return;
    setCustomBackgroundFraming({
      posX: stagedUpload.posX,
      posY: stagedUpload.posY,
      zoom: stagedUpload.zoom,
      dim: stagedUpload.dim,
    });
    const res = await uploadCustomBackground(stagedUpload.file);
    if (res.ok) {
      const name = stagedUpload.file.name;
      URL.revokeObjectURL(stagedUpload.previewUrl);
      setStagedUpload(null);
      setUploadStatus({
        type: 'ok',
        msg: t(
          uiLang,
          `"${name}" is now your wallpaper.`,
          `"${name}" artık duvar kağıdın.`,
        ),
      });
    } else {
      setUploadStatus({
        type: 'err',
        msg: t(
          uiLang,
          'Could not save the background image in browser storage.',
          'Arka plan resmi tarayıcı deposuna kaydedilemedi.',
        ),
      });
    }
  };

  const handleRemoveBackground = async () => {
    await removeCustomBackground();
    setUploadStatus({
      type: 'ok',
      msg: t(
        uiLang,
        'Wallpaper removed.',
        'Duvar kağıdı kaldırıldı.',
      ),
    });
  };

  const handleResetAll = async () => {
    await resetToDefaults();
    setUploadStatus(null);
    setResetFeedback(true);
    setTimeout(() => setResetFeedback(false), 2400);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Page Header & Quick Actions */}
      <section className="va-card p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl text-balance">
              {t(uiLang, 'Settings', 'Ayarlar')}
            </h1>

          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Surface Polarity (Light / Dark) */}
            <div
              role="group"
              aria-label={t(uiLang, 'Color Mode', 'Renk Modu')}
              className="va-inset flex items-center gap-1 p-1"
            >
              <button
                type="button"
                onClick={() => handleSetMode('light')}
                aria-pressed={activeMode === 'light'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer va-radius-sm ${
                  activeMode === 'light'
                    ? 'va-btn-primary shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Sun className="h-4 w-4" aria-label={t(uiLang, 'Light', 'Açık')} />
              </button>
              <button
                type="button"
                onClick={() => handleSetMode('dark')}
                aria-pressed={activeMode === 'dark'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer va-radius-sm ${
                  activeMode === 'dark'
                    ? 'va-btn-primary shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Moon className="h-4 w-4" aria-label={t(uiLang, 'Dark', 'Koyu')} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleResetAll()}
              aria-label={t(uiLang, 'Reset to defaults', 'Varsayılanlara sıfırla')}
              title={t(uiLang, 'Reset to defaults', 'Varsayılanlara sıfırla')}
              className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {resetFeedback && (
          <p
            role="status"
            className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          >
            {t(
              uiLang,
              'All themes, fonts, and visual settings were restored to defaults.',
              'Tüm tema, yazı tipi ve görsel ayarlar varsayılan değerlere döndürüldü.',
            )}
          </p>
        )}
      </section>

      {/* BASICS: the settings people actually change, as simple rows */}
      <section className="va-card divide-y divide-slate-200/70 p-0 dark:divide-slate-700/60">
        {(
          [
            {
              label: t(uiLang, 'Daily goal', 'Günlük hedef'),
              icon: Target,
              value: dailyGoal,
              options: [10, 20, 30, 50].map((g) => ({ value: g, label: String(g) })),
              onPick: (v: number) => onChangeDailyGoal(v as DailyGoalOption),
            },
            {
              label: t(uiLang, 'Language', 'Dil'),
              icon: Languages,
              value: uiLang,
              options: [
                { value: 'en', label: 'English' },
                { value: 'tr', label: 'Türkçe' },
              ],
              onPick: (v: string) => onChangeUiLang(v as UiLanguage),
            },
          ] as Array<{ label: string; icon: typeof Target; value: string | number; options: Array<{ value: string | number; label: string }>; onPick: (v: never) => void }>
        ).map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3 font-bold text-slate-900 dark:text-slate-100">
              <row.icon className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
              {row.label}
            </div>
            <div className="va-inset inline-flex shrink-0 p-1" role="radiogroup" aria-label={row.label}>
              {row.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={row.value === opt.value}
                  onClick={() => row.onPick(opt.value as never)}
                  className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                    row.value === opt.value ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button type="button" onClick={onOpenAccount} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer">
          <span className="flex items-center gap-3 font-bold text-slate-900 dark:text-slate-100">
            <UserRound className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Account', 'Hesap')}
          </span>
          <span className="text-xl font-black text-slate-400" aria-hidden="true">›</span>
        </button>
      </section>

      {/* Install, feedback, legal, moderation */}
      <section className="va-card divide-y divide-slate-200/70 overflow-hidden dark:divide-slate-700/60">
        {planLabel && (
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <span className="flex items-center gap-3 font-bold text-slate-900 dark:text-slate-100">
              <SparkIcon className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Plan', 'Plan')}
            </span>
            <span className="text-sm font-semibold text-slate-500">{planLabel}</span>
          </div>
        )}
        {!pwa.installed && !isNativeApp && (
          <div className="px-5 py-4">
            <button
              type="button"
              onClick={async () => {
                if (pwa.canPrompt) await pwa.install();
                else setInstallHelp((v) => !v);
              }}
              className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-3 font-bold text-slate-900 dark:text-slate-100">
                <InstallIcon className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
                {t(uiLang, 'Put Zekimo on your phone', 'Zekimo’yu telefonuna ekle')}
              </span>
              <span className="text-xl font-black text-slate-400" aria-hidden="true">›</span>
            </button>
            {installHelp && (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {pwa.ios
                  ? t(
                      uiLang,
                      'In Safari, tap the Share button, then “Add to Home Screen”. Zekimo opens like an app and works offline.',
                      'Safari’de Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun. Zekimo uygulama gibi açılır ve çevrimdışı çalışır.',
                    )
                  : t(
                      uiLang,
                      'In Chrome, open the ⋮ menu and choose “Install app” or “Add to Home screen”.',
                      'Chrome’da ⋮ menüsünü aç ve “Uygulamayı yükle” ya da “Ana ekrana ekle”yi seç.',
                    )}
              </p>
            )}
          </div>
        )}
        <button type="button" onClick={onOpenFeedback} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer">
          <span className="flex items-center gap-3 font-bold text-slate-900 dark:text-slate-100">
            <MessageSquare className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Send feedback', 'Geri bildirim gönder')}
          </span>
          <span className="text-xl font-black text-slate-400" aria-hidden="true">›</span>
        </button>
        {onOpenModeration && (
          <button type="button" onClick={onOpenModeration} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer">
            <span className="flex items-center gap-3 font-bold text-slate-900 dark:text-slate-100">
              <ShieldCheck className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Moderation', 'Moderasyon')}
            </span>
            <span className="text-xl font-black text-slate-400" aria-hidden="true">›</span>
          </button>
        )}
        <div className="flex items-center gap-3 px-5 py-4 text-sm font-semibold">
          <FileText className="h-5 w-5 shrink-0 va-accent-text" aria-hidden="true" />
          <a href={`${import.meta.env.BASE_URL}privacy.html`} className="text-slate-700 hover:underline dark:text-slate-200">
            {t(uiLang, 'Privacy', 'Gizlilik')}
          </a>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <a href={`${import.meta.env.BASE_URL}terms.html`} className="text-slate-700 hover:underline dark:text-slate-200">
            {t(uiLang, 'Terms', 'Koşullar')}
          </a>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <a href={`${import.meta.env.BASE_URL}credits.html`} className="text-slate-700 hover:underline dark:text-slate-200">
            {t(uiLang, 'Credits', 'Emeği geçenler')}
          </a>
        </div>
      </section>

      {/* SECTION 1: THEMES */}
      <section aria-labelledby="settings-themes-heading" className="va-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="settings-themes-heading"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <Sparkles className="h-5 w-5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Themes', 'Temalar')}
            </h2>
            {unlockedThemeIds && unlockedThemeIds.length < VISUAL_THEMES.length && (
              <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t(
                  uiLang,
                  'Showing your unlocked themes. Visit the Theme Store to discover and unlock more with XP.',
                  'Yalnızca kilidini açtığın temalar gösteriliyor. XP ile yeni temalar keşfetmek için Tema Mağazasına göz at.',
                )}
              </p>
            )}
          </div>
          {onOpenThemeStore && (
            <button
              type="button"
              onClick={onOpenThemeStore}
              className="va-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 va-accent-text" fill="currentColor" aria-hidden="true" />
              {t(uiLang, 'Theme Store', 'Tema Mağazası')} · {xpTotal.toLocaleString(uiLang === 'tr' ? 'tr-TR' : 'en-US')} XP
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {VISUAL_THEMES.filter(
            (themeItem) =>
              !unlockedThemeIds ||
              isThemeUnlocked(themeItem.id, unlockedThemeIds) ||
              themeItem.id === settings.visualTheme,
          ).map((themeItem) => {
            const isSelected = settings.visualTheme === themeItem.id;
            return (
              <button
                key={themeItem.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setVisualTheme(themeItem.id);
                  playSfx('good');
                }}
                className={`group flex flex-col justify-between p-4 text-left transition-all cursor-pointer va-subcard ${
                  isSelected ? 'va-selected-ring' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-xl">
                    <ThemeMiniPreview themeId={themeItem.id} accentColor={themeItem.defaultAccent} />
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold">
                        {uiLang === 'tr' ? themeItem.nameTr : themeItem.nameEn}
                      </h3>
                    </div>

                    {isSelected && (
                      <span className="va-btn-primary inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold shrink-0">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Selected', 'Seçili')}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Profile Static Avatar Selector — Unlocked & Default Avatars Only */}
      {onSelectAvatar && (() => {
        const ownedAvatars = AVATAR_CATALOG.filter(
          (av) => unlockedAvatarIds.includes(av.id) || (selectedAvatarId !== null && av.id === selectedAvatarId),
        );
        const remainingToUnlock = Math.max(0, AVATAR_CATALOG.length - ownedAvatars.length);
        return (
          <section aria-labelledby="settings-avatar-heading" className="va-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="settings-avatar-heading" className="font-display text-xl font-bold">
                    {t(uiLang, 'Profile Avatar', 'Profil Avatarı')}
                  </h2>
                  <span className="va-inset px-2 py-0.5 text-[11px] font-bold opacity-75 tabular-nums">
                    {ownedAvatars.length} / {AVATAR_CATALOG.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    uiLang,
                    'Choose from your unlocked profile avatars. New avatars unlock automatically as you earn XP.',
                    'Kilidini açtığın profil avatarlarından birini seç. XP kazandıkça yeni avatarlar otomatik açılır.',
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedAvatarId && (
                  <button
                    type="button"
                    onClick={() => onSelectAvatar(null)}
                    className="va-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {t(uiLang, 'Reset to initial', 'Baş harfe dön')}
                  </button>
                )}
              </div>
            </div>

            {ownedAvatars.length > 0 ? (
              <div
                data-testid="settings-unlocked-avatar-grid"
                className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-6"
              >
                {ownedAvatars.map((av) => {
                  const active = selectedAvatarId === av.id;
                  const themeMeta = getThemeMeta(av.themeId);
                  return (
                    <button
                      key={av.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onSelectAvatar(av.id);
                        playSfx('good');
                      }}
                      title={`${uiLang === 'tr' ? av.nameTr : av.nameEn} · ${uiLang === 'tr' ? themeMeta.nameTr : themeMeta.nameEn}`}
                      className={`va-subcard relative flex flex-col items-center gap-1.5 p-2.5 text-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--va-accent)] ${
                        active ? 'va-selected-ring' : ''
                      }`}
                    >
                      <div className="relative">
                        <img
                          src={av.imageUrl}
                          alt={uiLang === 'tr' ? av.nameTr : av.nameEn}
                          loading="lazy"
                          className="h-12 w-12 rounded-full object-cover shadow-xs"
                        />
                        {active && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                            <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <span className="line-clamp-1 text-[11px] font-bold">
                        {uiLang === 'tr' ? av.nameTr : av.nameEn}
                      </span>
                      <span className="line-clamp-1 text-[9px] font-semibold opacity-60">
                        {uiLang === 'tr' ? themeMeta.nameTr : themeMeta.nameEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="va-inset flex flex-col items-center gap-2.5 p-5 text-center">
                <p className="text-xs font-semibold opacity-75">
                  {t(
                    uiLang,
                    'No avatars unlocked yet. Earn XP to unlock themed avatars on the Reward Road.',
                    'Henüz açılmış avatar yok. Ödül Yolunda tema uyumlu avatarlar açmak için XP kazan.',
                  )}
                </p>
                {onOpenThemeStore && (
                  <button
                    type="button"
                    onClick={onOpenThemeStore}
                    className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Explore Reward Road', 'Ödül Yolunu Keşfet')}
                  </button>
                )}
              </div>
            )}

            {remainingToUnlock > 0 && ownedAvatars.length > 0 && (
              <div className="va-inset flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                <span className="font-semibold opacity-75">
                  {t(
                    uiLang,
                    `${remainingToUnlock} more avatars can be unlocked through the Reward Road.`,
                    `Ödül Yolu üzerinden açılabilecek ${remainingToUnlock} avatar daha var.`,
                  )}
                </span>
                {onOpenThemeStore && (
                  <button
                    type="button"
                    onClick={onOpenThemeStore}
                    className="inline-flex items-center gap-1 font-extrabold va-accent-text hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Open Reward Road', 'Ödül Yolunu Aç')}
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })()}

      {/* Redeem Code (Normal Users — lives exclusively in Settings) */}
      {onRedeemXpAwarded && onRefreshServerState && (
        <RedeemCodePanel
          uiLang={uiLang}
          signedIn={signedIn}
          devSandboxMode={devOverrideAllowed && devOverrideOn && !signedIn}
          currentXp={xpTotal}
          redemptions={redemptions}
          onRequestSignIn={onOpenAccount}
          onXpAwarded={onRedeemXpAwarded}
          onRefreshState={onRefreshServerState}
        />
      )}

      {/* Temporary Development-Only Developer Mode Switch (strictly disabled in production builds) */}
      {devOverrideAllowed && (
        <section aria-labelledby="settings-dev-override-heading" className="va-card border-amber-400/45 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Terminal className="h-4 w-4 text-amber-500" aria-hidden="true" />
                <h2 id="settings-dev-override-heading" className="font-display text-base font-extrabold">
                  {t(uiLang, 'Developer Mode', 'Geliştirici Modu')}
                </h2>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {t(uiLang, 'Dev Only', 'Yalnızca Geliştirme')}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {t(
                  uiLang,
                  'Temporary development testing switch (disabled by default in production). Enables isolated sandbox access to the Developer Panel & Redeem Codes while sign-in is unavailable.',
                  'Geçici geliştirme testi anahtarı (üretim derlemelerinde varsayılan kapalı). Giriş yapılamıyorken Geliştirici Paneli ve Kod Kullanmayı izole test verisiyle açar.',
                )}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={devOverrideOn}
              aria-label={t(uiLang, 'Toggle Developer Mode', 'Geliştirici Modunu aç/kapat')}
              onClick={handleToggleDevOverride}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                devOverrideOn
                  ? 'va-btn-primary border-transparent'
                  : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  devOverrideOn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>
      )}

      {/* Dedicated Developer Panel (server-verified developer OR explicitly enabled dev-only sandbox) */}
      {((isDeveloper && serverUserId && devPanelOpen) || (devOverrideAllowed && devOverrideOn)) &&
        onDevSelfProgressionUpdated && (
          <DeveloperPanel
            uiLang={uiLang}
            currentUserId={serverUserId ?? 'dev-sandbox-user'}
            localXp={xpTotal}
            sandboxMode={!isDeveloper || !serverUserId}
            onSelfProgressionUpdated={onDevSelfProgressionUpdated}
          />
        )}

      {/* Course pictures + menu icons */}
      {/* Everything beyond the theme is folded away so the page stays calm */}
      <details className="group space-y-8">
        <summary className="va-card flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-extrabold [&::-webkit-details-marker]:hidden">
          <span>
            {t(uiLang, 'More options', 'Daha fazla seçenek')}
            <span className="mt-1 flex items-center gap-2 text-slate-400" aria-hidden="true">
              <Type className="h-4 w-4" />
              <Palette className="h-4 w-4" />
              <ImageIcon className="h-4 w-4" />
              <Sparkles className="h-4 w-4" />
            </span>
          </span>
          <span className="text-xl font-black text-slate-400 transition-transform group-open:rotate-90" aria-hidden="true">›</span>
        </summary>
        <div className="mt-8 space-y-8">
      <section aria-labelledby="settings-extras-heading" className="va-card p-6 space-y-5">
        <h2 id="settings-extras-heading" className="font-display text-xl font-bold">
          {t(uiLang, 'Extras', 'Ekstralar')}
        </h2>
        {(
          [
            {
              key: 'courseArt' as const,
              label: t(uiLang, 'Course pictures', 'Kurs resimleri'),
              hint: t(uiLang, 'What the course cards on Learn show.', 'Öğren sayfasındaki kurs kartlarında ne görünsün.'),
              options: [
                { value: 'posters', label: t(uiLang, 'Posters', 'Posterler') },
                { value: 'letters', label: t(uiLang, 'Letters', 'Harfler') },
                { value: 'plain', label: t(uiLang, 'Plain', 'Sade') },
              ],
            },
            {
              key: 'navIcons' as const,
              label: t(uiLang, 'Menu icons', 'Menü simgeleri'),
              hint: t(uiLang, 'Match the theme, or one colour each.', 'Temaya uysun ya da her biri ayrı renk olsun.'),
              options: [
                { value: 'theme', label: t(uiLang, 'Match theme', 'Temaya uy') },
                { value: 'colour', label: t(uiLang, 'Colourful', 'Renkli') },
              ],
            },
          ]
        ).map((row) => (
          <div key={row.key} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-bold">{row.label}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{row.hint}</div>
            </div>
            <div className="va-inset inline-flex w-fit p-1" role="radiogroup" aria-label={row.label}>
              {row.options.map((opt) => {
                const active = prefs[row.key] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPref(row.key, opt.value as never)}
                    className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                      active ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Immersive Mode */}
        <div className="flex flex-col gap-2 border-t border-slate-200/60 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/60">
          <div>
            <div className="text-sm font-bold">
              {t(uiLang, 'Immersive Mode', 'Odak Modu')}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                uiLang,
                'Hide dashboard headings, library/add buttons, and widget controls for a cleaner workspace.',
                'Daha sade bir çalışma alanı için panel başlıklarını, kütüphane/ekle düğmelerini ve widget kontrollerini gizler.',
              )}
            </div>
          </div>
          <div
            className="va-inset inline-flex w-fit p-1"
            role="radiogroup"
            aria-label={t(uiLang, 'Immersive Mode', 'Odak Modu')}
          >
            {(
              [
                { value: false, label: t(uiLang, 'Off', 'Kapalı') },
                { value: true, label: t(uiLang, 'On', 'Açık') },
              ] as const
            ).map((opt) => {
              const active = prefs.immersiveMode === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setImmersiveMode(opt.value)}
                  className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                    active ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Independent Compact Navigation Sidebar setting — revealed when Immersive Mode is ON */}
        {prefs.immersiveMode && (
          <div className="flex flex-col gap-2 border-t border-slate-200/60 pl-3 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/60">
            <div>
              <div className="text-sm font-bold">
                {t(uiLang, 'Compact Navigation Sidebar', 'Kompakt Gezinme Çubuğu')}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  uiLang,
                  'Replace the sidebar with an ultra-compact floating icon bar. Turn off to restore the full sidebar while staying in Immersive Mode.',
                  'Kenar çubuğunu yalnızca simgelerden oluşan ultra-kompakt yüzen menüye dönüştürür. Odak Modunda kalarak tam menüyü görmek için kapatabilirsin.',
                )}
              </div>
            </div>
            <div
              className="va-inset inline-flex w-fit p-1"
              role="radiogroup"
              aria-label={t(uiLang, 'Compact Navigation Sidebar', 'Kompakt Gezinme Çubuğu')}
            >
              {(
                [
                  { value: true, label: t(uiLang, 'On', 'Açık') },
                  { value: false, label: t(uiLang, 'Off', 'Kapalı') },
                ] as const
              ).map((opt) => {
                const active = prefs.compactSidebar === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPref('compactSidebar', opt.value)}
                    className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                      active ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Christmas Snowfall Effect */}
        <div className="flex flex-col gap-2 border-t border-slate-200/60 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/60">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Snowflake className="h-4 w-4 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Christmas Snowfall', 'Yılbaşı Kar Yağışı')}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                uiLang,
                'Gentle falling snow when the Christmas theme is active (automatically pauses with reduced motion).',
                'Yılbaşı teması aktifken nazik kar yağışı efekti (azaltılmış harekette otomatik durur).',
              )}
            </div>
          </div>
          <div
            className="va-inset inline-flex w-fit p-1"
            role="radiogroup"
            aria-label={t(uiLang, 'Christmas Snowfall', 'Yılbaşı Kar Yağışı')}
          >
            {(
              [
                { value: true, label: t(uiLang, 'On', 'Açık') },
                { value: false, label: t(uiLang, 'Off', 'Kapalı') },
              ] as const
            ).map((opt) => {
              const active = prefs.snowfallEnabled === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPref('snowfallEnabled', opt.value)}
                  className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                    active ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: TYPOGRAPHY & THEME PAIRING / MANUAL OVERRIDE */}
      <section aria-labelledby="settings-fonts-heading" className="va-card p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2
              id="settings-fonts-heading"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <Type className="h-5 w-5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Font', 'Yazı tipi')}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {t(
                uiLang,
                'Each theme comes with its own font. Pick a different one below if you like.',
                'Her temanın kendi yazı tipi var. İstersen aşağıdan başka birini seç.',
              )}
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            SIL OFL 1.1 · Local WOFF2
          </span>
        </div>

        {/* Automatic vs Manual Font Override Status Bar */}
        <div className="va-inset flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold va-radius-xs ${
                  isFontOverridden
                    ? 'border border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'va-accent-bg'
                }`}
              >
                <Wand2 className="h-3 w-3" aria-hidden="true" />
                {isFontOverridden
                  ? t(uiLang, 'Custom font', 'Özel yazı tipi')
                  : t(uiLang, 'Automatic Theme Default', 'Otomatik Tema Varsayılanı')}
              </span>
              <span className="text-xs font-semibold">
                {selectedFontMeta.name}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isFontOverridden
                ? t(
                    uiLang,
                    `Manual override active. Switching themes keeps ${selectedFontMeta.name} until you restore the theme default (${themeDefaultFontMeta.name}).`,
                    `Manuel seçim etkin. Tema değiştirseniz bile varsayılan (${themeDefaultFontMeta.name}) geri yüklenene kadar ${selectedFontMeta.name} korunur.`,
                  )
                : t(
                    uiLang,
                    `Automatically paired with ${uiLang === 'tr' ? activeThemeMeta.nameTr : activeThemeMeta.nameEn} (${themeDefaultFontMeta.name}).`,
                    `${uiLang === 'tr' ? activeThemeMeta.nameTr : activeThemeMeta.nameEn} teması ile otomatik eşleştirildi (${themeDefaultFontMeta.name}).`,
                  )}
            </p>
          </div>

          <button
            type="button"
            disabled={!isFontOverridden}
            onClick={restoreThemeDefaultFont}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold shrink-0 transition-all va-radius-sm ${
              isFontOverridden
                ? 'va-btn-primary cursor-pointer'
                : 'va-btn-secondary opacity-50 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t(uiLang, 'Reset font', 'Yazı tipini sıfırla')}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FONT_OPTIONS.map((font) => {
            const isSelected = settings.fontFamily === font.id;
            const isThemeDefault = themeDefaultFont === font.id;
            const isManualChoice = isSelected && isFontOverridden;
            return (
              <button
                key={font.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFontFamily(font.id)}
                className={`flex flex-col justify-between p-4 text-left transition-all cursor-pointer va-subcard ${
                  isSelected ? 'va-selected-ring' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="truncate text-base font-bold"
                        style={{ fontFamily: font.cssFamily }}
                      >
                        {font.name}
                      </span>
                      {font.isRetro && (
                        <span className="border border-amber-500/60 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-amber-800 dark:text-amber-300 va-radius-xs">
                          RETRO
                        </span>
                      )}
                    </div>

                    {isSelected && (
                      <span className="va-btn-primary inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold shrink-0">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Selected', 'Seçili')}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {uiLang === 'tr' ? font.descriptionTr : font.descriptionEn}
                  </p>

                  <div
                    className="va-inset mt-3 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100"
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {FONT_SAMPLE_SENTENCE}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    {isThemeDefault && (
                      <span className="font-semibold va-accent-text">
                        {t(uiLang, 'Theme Default', 'Tema Varsayılanı')}
                      </span>
                    )}
                    {isManualChoice && !isThemeDefault && (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {t(uiLang, 'Manual Override', 'Manuel Seçim')}
                      </span>
                    )}
                    {!isThemeDefault && !isManualChoice && <span>{font.license}</span>}
                  </div>
                  <span className="tabular-nums">{font.weightsLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3 & 4: THEME-ADAPTIVE APPEARANCE CONTROLS + STICKY LIVE PREVIEW */}
      <div>
        {/* Controls Column (7 cols) */}
        <section
          aria-labelledby="settings-appearance-heading"
          className="va-card p-6 space-y-6"
        >
          <div>
            <h2
              id="settings-appearance-heading"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <Palette className="h-5 w-5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Appearance & Customization', 'Görünüm ve Özelleştirme')}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {t(
                uiLang,
                'Controls adapt to the active theme so translucent themes offer blur & glass sliders while Neon adjusts glow intensity and Minimal/Classic/Retro preserve clean native styling.',
                'Kontroller aktif temaya uyum sağlar: saydam temalar bulanıklık ve opaklık sunarken Neon parlaklık ayarı sağlar; Minimal, Klasik ve Retro özgün dokularını korur.',
              )}
            </p>
          </div>

          {/* A. Theme Colors */}
          <div className="space-y-3 border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="va-accent-picker" className="text-sm font-bold">
                {t(uiLang, 'Accent colour', 'Vurgu rengi')}
              </label>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums uppercase">
                {settings.accentColor}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = settings.accentColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setAccentColor(swatch.hex)}
                    title={uiLang === 'tr' ? swatch.nameTr : swatch.nameEn}
                    aria-label={`${t(uiLang, 'Select accent color', 'Vurgu rengi seç')}: ${uiLang === 'tr' ? swatch.nameTr : swatch.nameEn} (${swatch.hex})`}
                    aria-pressed={active}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      active
                        ? 'scale-110 border-slate-900 dark:border-white shadow-md'
                        : 'border-white/80 dark:border-slate-800 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && <Check className="h-4 w-4 text-white drop-shadow" aria-hidden="true" />}
                  </button>
                );
              })}

              <label
                htmlFor="va-accent-picker"
                className="va-inset inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <input
                  id="va-accent-picker"
                  type="color"
                  value={settings.accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span>{t(uiLang, 'Custom Color', 'Özel Renk')}</span>
              </label>
            </div>
          </div>

          {/* B. Theme-Specific Surface Controls */}
          <div className="space-y-5 border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            {activeThemeMeta.supportsGlass && (
              <>
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="va-opacity-slider" className="font-bold">
                      {t(uiLang, 'Transparency', 'Saydamlık')}
                    </label>
                    <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                      {settings.glassOpacity}%
                    </span>
                  </div>
                  <input
                    id="va-opacity-slider"
                    type="range"
                    min={25}
                    max={95}
                    step={1}
                    value={settings.glassOpacity}
                    onChange={(e) => setGlassOpacity(Number(e.target.value))}
                    className="va-range mt-2 w-full cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>25% ({t(uiLang, 'More translucent', 'Daha saydam')})</span>
                    <span>95% ({t(uiLang, 'More solid', 'Daha opak')})</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="va-blur-slider" className="font-bold">
                      {t(uiLang, 'Background blur', 'Arka plan bulanıklığı')}
                    </label>
                    <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                      {settings.blurIntensity} px
                    </span>
                  </div>
                  <input
                    id="va-blur-slider"
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={settings.blurIntensity}
                    onChange={(e) => setBlurIntensity(Number(e.target.value))}
                    className="va-range mt-2 w-full cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>0 px ({t(uiLang, 'Crisp', 'Net')})</span>
                    <span>30 px ({t(uiLang, 'Deep blur', 'Yoğun bulanıklık')})</span>
                  </div>
                </div>
              </>
            )}

            {activeThemeMeta.supportsGlow && (
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="va-glow-slider" className="font-bold">
                    {t(uiLang, 'Glow', 'Parlaklık')}
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                    {settings.glowIntensity}%
                  </span>
                </div>
                <input
                  id="va-glow-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={settings.glowIntensity}
                  onChange={(e) => setGlowIntensity(Number(e.target.value))}
                  className="va-range mt-2 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>0% ({t(uiLang, 'Crisp wireframe', 'Net çizgisel')})</span>
                  <span>100% ({t(uiLang, 'Balanced cyber glow', 'Dengeli siber parlaklık')})</span>
                </div>
              </div>
            )}

            {activeThemeMeta.supportsRadiusControl && (
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="va-radius-slider" className="font-bold">
                    {t(uiLang, 'Roundness', 'Yuvarlaklık')}
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                    {settings.borderRadius} px
                  </span>
                </div>
                <input
                  id="va-radius-slider"
                  type="range"
                  min={0}
                  max={28}
                  step={1}
                  value={settings.borderRadius}
                  onChange={(e) => setBorderRadius(Number(e.target.value))}
                  className="va-range mt-2 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>0 px ({t(uiLang, 'Sharp', 'Keskin')})</span>
                  <span>28 px ({t(uiLang, 'Rounded', 'Yuvarlak')})</span>
                </div>
              </div>
            )}

            {(!activeThemeMeta.supportsGlass || !activeThemeMeta.supportsRadiusControl) && (
              <div className="va-inset p-3.5 text-xs text-slate-600 dark:text-slate-300">
                {settings.visualTheme === 'retro'
                  ? t(
                      uiLang,
                      'Retro Workstation uses fixed 2px pixel corners and 3D beveled borders instead of glass blur or soft glow.',
                      'Retro teması, cam bulanıklığı veya yumuşak parıltı yerine sabit 2px piksel köşeler ve 3B kabartmalı kenarlıklar kullanır.',
                    )
                  : settings.visualTheme === 'osmo'
                      ? t(
                          uiLang,
                          'Zekimo uses solid chunky surfaces with thick outlines — no glass blur or glow.',
                          'Zekimo teması kalın çizgili, düz ve tombul yüzeyler kullanır — cam bulanıklığı veya parıltı yok.',
                        )
                      : t(
                          uiLang,
                          'Neon renders crisp high-contrast panels tuned with controlled luminous borders.',
                          'Neon teması, kontrollü ışıklı kenarlıklarla yüksek kontrastlı net paneller sunar.',
                        )}
              </div>
            )}
          </div>

          {/* F. Animations */}
          <div className="border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold">
                  {t(uiLang, 'Animations', 'Animasyonlar')}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {systemReducedMotion
                    ? t(
                        uiLang,
                        'Your browser or OS prefers reduced motion; transitions remain minimized automatically.',
                        'Tarayıcı veya işletim sisteminiz azaltılmış hareket tercih ediyor; geçişler otomatik en aza indirilir.',
                      )
                    : t(
                        uiLang,
                        'Smooth subtle transitions across cards, controls, and backdrop layers.',
                        'Kartlar, kontroller ve arka plan katmanları için akıcı ve ölçülü geçişler.',
                      )}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.animationsEnabled}
                aria-label={t(uiLang, 'Toggle interface animations', 'Arayüz animasyonlarını aç/kapat')}
                onClick={() => setAnimationsEnabled(!settings.animationsEnabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  settings.animationsEnabled
                    ? 'va-btn-primary border-transparent'
                    : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    settings.animationsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold">{t(uiLang, 'Sound effects', 'Ses efektleri')}</div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {t(
                    uiLang,
                    'A short sound for right and wrong answers and when you finish.',
                    'Doğru ve yanlış cevaplarda ve bitirdiğinde kısa bir ses.',
                  )}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.sounds}
                aria-label={t(uiLang, 'Toggle sound effects', 'Ses efektlerini aç/kapat')}
                onClick={() => {
                  setPref('sounds', !prefs.sounds);
                  if (!prefs.sounds) window.setTimeout(() => playSfx('good'), 0);
                }}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  prefs.sounds
                    ? 'va-btn-primary border-transparent'
                    : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    prefs.sounds ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* D. Background Customization */}
          <div className="space-y-4 border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div>
              <h3 className="text-sm font-bold">
                {t(uiLang, 'Theme Wallpapers', 'Tema Duvar Kağıtları')} ·{' '}
                {uiLang === 'tr' ? activeThemeMeta.nameTr : activeThemeMeta.nameEn}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {t(
                  uiLang,
                  'Pick an unlocked wallpaper for this theme, or upload your own picture below.',
                  'Bu tema için açık olan bir duvar kağıdı seç veya aşağıdan kendi görselini yükle.',
                )}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {getWallpapersForTheme(settings.visualTheme).map((wp) => {
                const unlocked = Boolean(wp.isThemeBase || unlockedWallpaperIds.includes(wp.id));
                const req = getXpRequirementForWallpaper(wp.id);
                const active =
                  settings.backgroundPreset === 'theme-default' &&
                  (wp.isThemeBase ? !settings.themeWallpaperId : settings.themeWallpaperId === wp.id);
                return (
                  <button
                    key={wp.id}
                    type="button"
                    disabled={!unlocked}
                    aria-pressed={active}
                    onClick={() => {
                      setThemeWallpaper(wp.isThemeBase ? null : wp.id);
                      playSfx('good');
                    }}
                    className={`flex flex-col overflow-hidden p-2.5 text-left transition-all va-subcard ${
                      active ? 'va-selected-ring' : ''
                    } ${unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-65'}`}
                  >
                    <div
                      className="relative h-16 w-full border border-white/50 va-radius-sm"
                      style={{ background: activeMode === 'dark' ? wp.darkCss : wp.lightCss }}
                    >
                      {!unlocked && (
                        <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          {req} XP
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold">
                        {uiLang === 'tr' ? wp.nameTr : wp.nameEn}
                      </span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0 va-accent-text" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {BACKGROUND_PRESETS.map((preset) => {
                const active = settings.backgroundPreset === preset.id && !settings.themeWallpaperId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBackgroundPreset(preset.id)}
                    className={`flex flex-col overflow-hidden p-2.5 text-left transition-all cursor-pointer va-subcard ${
                      active ? 'va-selected-ring' : ''
                    }`}
                  >
                    <div
                      className="h-14 w-full border border-white/50 va-radius-sm"
                      style={{ background: preset.previewCss }}
                    />
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold">
                        {uiLang === 'tr' ? preset.nameTr : preset.nameEn}
                      </span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0 va-accent-text" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Local Image Upload (IndexedDB) with Live Framing Preview */}
            <div className="va-inset p-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {t(uiLang, 'Upload Custom Wallpaper', 'Özel Duvar Kağıdı Yükle')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {customBackgroundMeta
                      ? `${customBackgroundMeta.fileName} · ${(customBackgroundMeta.size / (1024 * 1024)).toFixed(2)} MB`
                      : t(
                          uiLang,
                          'Supports PNG, JPG, WebP up to 8 MB · Available anytime independently of Reward Road.',
                          'En fazla 8 MB PNG, JPG, WebP desteklenir · Ödül Yolundan bağımsız olarak her zaman kullanılabilir.',
                        )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    id="va-bg-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif,.jpg,.jpeg,.png,.webp,.gif,.avif"
                    onChange={(e) => void handleBackgroundFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Upload Wallpaper', 'Duvar Kağıdı Yükle')}
                  </button>

                  {customBackgroundUrl && (
                    <>
                      {settings.backgroundPreset !== 'custom-upload' && (
                        <button
                          type="button"
                          onClick={() => setBackgroundPreset('custom-upload')}
                          className="va-btn-secondary px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          {t(uiLang, 'Use Uploaded', 'Yükleneni Kullan')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleRemoveBackground()}
                        className="inline-flex items-center gap-1.5 border border-rose-300 bg-rose-50/80 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 va-radius-sm cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Remove Background', 'Arka Planı Kaldır')}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Staged Upload Preview & Crop/Position Controls Before Applying */}
              {stagedUpload && (
                <div className="va-card space-y-3 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">
                      {t(uiLang, 'Preview & Frame Before Applying', 'Uygulamadan Önce Önizle ve Konumlandır')}
                    </span>
                    <span className="truncate font-mono text-[11px] opacity-65">{stagedUpload.file.name}</span>
                  </div>
                  <div className="relative h-36 w-full overflow-hidden rounded-xl border border-slate-300/60 dark:border-slate-700">
                    <img
                      src={stagedUpload.previewUrl}
                      alt=""
                      className="h-full w-full object-cover"
                      style={{
                        objectPosition: `${stagedUpload.posX}% ${stagedUpload.posY}%`,
                        transform: `scale(${stagedUpload.zoom / 100})`,
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundColor:
                          activeMode === 'dark'
                            ? `rgba(2, 6, 23, ${(stagedUpload.dim + 18) / 100})`
                            : `rgba(248, 250, 252, ${stagedUpload.dim / 100})`,
                      }}
                    />
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="text-[11px] font-bold">
                      {t(uiLang, 'Horizontal Position', 'Yatay Konum')} ({stagedUpload.posX}%)
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={stagedUpload.posX}
                        onChange={(e) => setStagedUpload((s) => (s ? { ...s, posX: Number(e.target.value) } : null))}
                        className="va-range mt-1 w-full"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      {t(uiLang, 'Vertical Position', 'Dikey Konum')} ({stagedUpload.posY}%)
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={stagedUpload.posY}
                        onChange={(e) => setStagedUpload((s) => (s ? { ...s, posY: Number(e.target.value) } : null))}
                        className="va-range mt-1 w-full"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      {t(uiLang, 'Crop / Zoom', 'Yakınlaştır')} ({stagedUpload.zoom}%)
                      <input
                        type="range"
                        min={100}
                        max={180}
                        value={stagedUpload.zoom}
                        onChange={(e) => setStagedUpload((s) => (s ? { ...s, zoom: Number(e.target.value) } : null))}
                        className="va-range mt-1 w-full"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      {t(uiLang, 'Readability Tint', 'Okunabilirlik Perdesi')} ({stagedUpload.dim}%)
                      <input
                        type="range"
                        min={0}
                        max={65}
                        value={stagedUpload.dim}
                        onChange={(e) => setStagedUpload((s) => (s ? { ...s, dim: Number(e.target.value) } : null))}
                        className="va-range mt-1 w-full"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(stagedUpload.previewUrl);
                        setStagedUpload(null);
                      }}
                      className="va-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      {t(uiLang, 'Cancel', 'İptal')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleApplyStagedUpload()}
                      className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-extrabold cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                      {t(uiLang, 'Apply Wallpaper', 'Duvar Kağıdını Uygula')}
                    </button>
                  </div>
                </div>
              )}

              {/* Live Framing Adjustment for Already Active Custom Wallpaper */}
              {!stagedUpload && customBackgroundUrl && settings.backgroundPreset === 'custom-upload' && (
                <div className="grid gap-2.5 border-t border-slate-200/60 pt-3 sm:grid-cols-2 dark:border-slate-700/60">
                  <label className="text-[11px] font-bold">
                    {t(uiLang, 'Horizontal Position', 'Yatay Konum')} ({settings.customBgPosX ?? 50}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.customBgPosX ?? 50}
                      onChange={(e) => setCustomBackgroundFraming({ posX: Number(e.target.value) })}
                      className="va-range mt-1 w-full"
                    />
                  </label>
                  <label className="text-[11px] font-bold">
                    {t(uiLang, 'Vertical Position', 'Dikey Konum')} ({settings.customBgPosY ?? 50}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.customBgPosY ?? 50}
                      onChange={(e) => setCustomBackgroundFraming({ posY: Number(e.target.value) })}
                      className="va-range mt-1 w-full"
                    />
                  </label>
                  <label className="text-[11px] font-bold">
                    {t(uiLang, 'Crop / Zoom', 'Yakınlaştır')} ({settings.customBgZoom ?? 100}%)
                    <input
                      type="range"
                      min={100}
                      max={180}
                      value={settings.customBgZoom ?? 100}
                      onChange={(e) => setCustomBackgroundFraming({ zoom: Number(e.target.value) })}
                      className="va-range mt-1 w-full"
                    />
                  </label>
                  <label className="text-[11px] font-bold">
                    {t(uiLang, 'Readability Tint', 'Okunabilirlik Perdesi')} ({settings.customBgDim ?? 28}%)
                    <input
                      type="range"
                      min={0}
                      max={65}
                      value={settings.customBgDim ?? 28}
                      onChange={(e) => setCustomBackgroundFraming({ dim: Number(e.target.value) })}
                      className="va-range mt-1 w-full"
                    />
                  </label>
                </div>
              )}

              {uploadStatus && (
                <p
                  role={uploadStatus.type === 'err' ? 'alert' : 'status'}
                  className={`text-xs font-semibold ${
                    uploadStatus.type === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {uploadStatus.msg}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Separate Hidden Developer Access (decoupled from normal Redeem Code) */}
        <section className="va-card p-5 space-y-3">
          <details className="group/dev">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold opacity-70 hover:opacity-100 [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Developer Access', 'Geliştirici Erişimi')}
              </span>
              <span className="text-sm font-black transition-transform group-open/dev:rotate-90" aria-hidden="true">›</span>
            </summary>

            <div className="mt-3 space-y-3 border-t border-slate-200/60 pt-3 dark:border-slate-700/60">
              {isDeveloper && serverUserId ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {t(uiLang, 'Developer mode active (server verified).', 'Geliştirici modu aktif (sunucu doğrulamalı).')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDevPanelOpen((o) => !o)}
                    className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
                  >
                    <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                    {devPanelOpen
                      ? t(uiLang, 'Hide Developer Panel', 'Geliştirici Panelini Gizle')
                      : t(uiLang, 'Open Developer Panel', 'Geliştirici Panelini Aç')}
                  </button>
                </div>
              ) : !signedIn ? (
                <p className="text-xs opacity-70">
                  {t(
                    uiLang,
                    'Sign in to verify developer authorization on the backend.',
                    'Sunucu tarafında geliştirici yetkisini doğrulamak için giriş yap.',
                  )}
                </p>
              ) : (
                <form onSubmit={(e) => void handleActivateDeveloper(e)} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={devCodeInput}
                    onChange={(e) => setDevCodeInput(e.target.value)}
                    placeholder={t(uiLang, 'Developer access code', 'Geliştirici erişim kodu')}
                    autoComplete="off"
                    disabled={devBusy}
                    className="va-input flex-1 px-3 py-2 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    disabled={devBusy || devCodeInput.trim().length < 6}
                    className="va-btn-secondary px-4 py-2 text-xs font-extrabold disabled:opacity-45 cursor-pointer"
                  >
                    {devBusy ? t(uiLang, 'Verifying…', 'Doğrulanıyor…') : t(uiLang, 'Verify', 'Doğrula')}
                  </button>
                </form>
              )}

              {devStatus && (
                <p
                  role={devStatus.kind === 'err' ? 'alert' : 'status'}
                  className={`text-xs font-bold ${
                    devStatus.kind === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {devStatus.msg}
                </p>
              )}
            </div>
          </details>
        </section>

      </div>
        </div>
      </details>
    </div>
  );
}
