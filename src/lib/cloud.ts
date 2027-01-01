/**
 * Optional online features (accounts, publishing decks, community review).
 *
 * Zekimo works fully offline as a guest: progress lives in this browser.
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set (see docs/BACKEND_SETUP.md),
 * people can create an account to sync, publish decks and report bad content.
 * Without them, every function here is a safe no-op and the UI hides the online bits.
 */
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { VocabularyDeck } from '../types/vocab';
import { APP_SCHEME, isNativeApp, NATIVE_AUTH_REDIRECT } from './native';

// Zekimo's Supabase project. The publishable key is meant to be public: the
// database rules (Row Level Security in supabase/schema.sql) keep data safe.
// Set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY to point at another project.
const RAW_SUPABASE_URL =
  ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim() ||
  'https://ggwpnhhjnwxugxlbqgbg.supabase.co';
const SUPABASE_URL = RAW_SUPABASE_URL.replace(/\/+$/, '');
const SUPABASE_ANON_KEY =
  ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '').trim() ||
  'sb_publishable_pzeacb5xNHU0OSkBSFBVcw_Mraj0Wxg';

export const cloud: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        // Stay signed in on this device until you sign out
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

export const cloudEnabled = cloud !== null;

export type AuthErrorCode = 'CONFIG_MISSING' | 'UNREACHABLE' | 'PROVIDER_DISABLED';

export class AuthConnectionError extends Error {
  readonly code: AuthErrorCode;
  readonly host: string;

  constructor(code: AuthErrorCode, host: string, message: string) {
    super(message);
    this.name = 'AuthConnectionError';
    this.code = code;
    this.host = host;
  }
}

export function getAuthHost(): string {
  try {
    return new URL(SUPABASE_URL).hostname;
  } catch {
    return SUPABASE_URL || 'supabase';
  }
}

export function formatAuthError(err: unknown, uiLang: 'en' | 'tr'): string {
  if (err instanceof AuthConnectionError) {
    if (err.code === 'UNREACHABLE') {
      return uiLang === 'tr'
        ? `Kimlik doğrulama sunucusuna (${err.host}) ulaşılamıyor. Supabase projesi duraklatılmış veya bu önizleme ortamı için VITE_SUPABASE_URL tanımlanmamış olabilir. Çevrimdışı öğrenmeye devam edebilirsin.`
        : `Cannot reach the authentication server (${err.host}). The Supabase project may be paused or VITE_SUPABASE_URL may not be configured for this preview environment. You can keep learning offline.`;
    }
    if (err.code === 'PROVIDER_DISABLED') {
      return uiLang === 'tr'
        ? `Google ile giriş şu anda kimlik doğrulama sunucusunda (${err.host}) etkin değil.`
        : `Google sign-in is not enabled on the authentication server (${err.host}) yet.`;
    }
    return uiLang === 'tr'
      ? 'Çevrimiçi hesap özellikleri henüz yapılandırılmamış.'
      : 'Online account features are not configured yet.';
  }
  if (err instanceof Error && err.message) return err.message;
  return uiLang === 'tr' ? 'Giriş başlatılamadı.' : 'Could not start sign-in.';
}

interface AuthHealthSnapshot {
  ok: boolean;
  checkedAt: number;
  external: Record<string, boolean>;
}

const AUTH_HEALTH_TTL_MS = 60_000;
let authHealthCache: AuthHealthSnapshot | null = null;
let authHealthInflight: Promise<AuthHealthSnapshot> | null = null;

async function fetchAuthHealth(timeoutMs = 4500): Promise<AuthHealthSnapshot> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { ok: false, checkedAt: Date.now(), external: {} };
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? globalThis.setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      signal: controller?.signal,
    });
    if (!res.ok) {
      return { ok: false, checkedAt: Date.now(), external: {} };
    }
    const json = (await res.json()) as { external?: Record<string, boolean> };
    return {
      ok: true,
      checkedAt: Date.now(),
      external: json?.external ?? {},
    };
  } catch {
    return { ok: false, checkedAt: Date.now(), external: {} };
  } finally {
    if (timer !== undefined) globalThis.clearTimeout(timer);
  }
}

/**
 * Checks whether the configured Supabase Auth endpoint is actually reachable
 * before launching an OAuth popup/redirect, preventing dead-host browser errors.
 */
export async function checkAuthHealth(force = false): Promise<AuthHealthSnapshot> {
  if (!force && authHealthCache && Date.now() - authHealthCache.checkedAt < AUTH_HEALTH_TTL_MS) {
    return authHealthCache;
  }
  if (!authHealthInflight) {
    authHealthInflight = fetchAuthHealth().then((snap) => {
      authHealthCache = snap;
      authHealthInflight = null;
      return snap;
    });
  }
  return authHealthInflight;
}

// Warm the reachability snapshot silently on web load so healthy OAuth popups open
// synchronously inside the user's click gesture without triggering popup blockers.
if (cloud && typeof window !== 'undefined') {
  void checkAuthHealth();
}

/** Buckets in Supabase Storage for deck covers and card pictures. */
const COVER_BUCKET = 'deck-covers';
const CARD_IMAGE_BUCKET = 'card-images';

function requireCloud(): SupabaseClient {
  if (!cloud) {
    throw new AuthConnectionError('CONFIG_MISSING', getAuthHost(), 'Online features are not set up yet.');
  }
  return cloud;
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

/** Where a sign-in comes back to: this page on the web (preview or production), or app scheme on phones. */
function authRedirect(): string {
  if (isNativeApp) return NATIVE_AUTH_REDIRECT;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.startsWith('/') ? base : `/${base}`;
  return new URL(normalizedBase, window.location.origin).toString();
}

/** Sends a one-time sign-in link. Works as sign-up too: new emails get an account. */
export async function signInWithEmail(email: string): Promise<void> {
  const health = await checkAuthHealth();
  if (!health.ok) {
    throw new AuthConnectionError(
      'UNREACHABLE',
      getAuthHost(),
      `Authentication server ${getAuthHost()} is unreachable.`,
    );
  }
  const { error } = await requireCloud().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: authRedirect() },
  });
  if (error) throw error;
}

export type SignInProvider = 'google' | 'apple';

const OAUTH_POPUP_NAME = 'zekimo_oauth_popup';

export async function signInWithProvider(provider: SignInProvider): Promise<void> {
  const client = requireCloud();

  // Verify the Supabase Auth endpoint is reachable before opening a browser popup/redirect
  // so users never land on a dead-host browser error page in preview or offline environments.
  const health =
    authHealthCache && authHealthCache.ok && Date.now() - authHealthCache.checkedAt < AUTH_HEALTH_TTL_MS
      ? authHealthCache
      : await checkAuthHealth(true);

  if (!health.ok) {
    throw new AuthConnectionError(
      'UNREACHABLE',
      getAuthHost(),
      `Authentication server ${getAuthHost()} is unreachable.`,
    );
  }
  if (health.external[provider] === false) {
    throw new AuthConnectionError(
      'PROVIDER_DISABLED',
      getAuthHost(),
      `${provider} sign-in is disabled on ${getAuthHost()}.`,
    );
  }

  if (!isNativeApp) {
    // Prefer a centered OAuth popup so Zekimo stays open behind Google's consent screen;
    // gracefully fall back to a standard same-tab redirect if popups are blocked.
    const { data, error } = await client.auth.signInWithOAuth({
      provider,
      options: { redirectTo: authRedirect(), skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data?.url) throw new Error('Could not start sign-in.');

    const width = 500;
    const height = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const popup = window.open(
      data.url,
      OAUTH_POPUP_NAME,
      `popup=yes,width=${width},height=${height},left=${left},top=${top},noopener=no`,
    );
    if (!popup) {
      window.location.assign(data.url);
    }
    return;
  }
  // Inside the phone app: Google and Apple refuse to sign in inside an app's own web view,
  // so open the phone's browser and wait for it to hand the result back (see below).
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo: authRedirect(), skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Could not start sign-in.');
  const { Browser } = await import('@capacitor/browser');
  await Browser.open({ url: data.url });
}

// When the OAuth popup lands back on Zekimo after Google consent, Supabase persists the session
// into localStorage (which automatically notifies the opener tab) and the popup closes itself.
if (cloud && !isNativeApp && typeof window !== 'undefined' && window.name === OAUTH_POPUP_NAME && window.opener) {
  const hasAuthReturn =
    window.location.hash.includes('access_token=') ||
    window.location.search.includes('code=') ||
    window.location.hash.includes('error=') ||
    window.location.search.includes('error=');
  if (hasAuthReturn) {
    void cloud.auth.getSession().finally(() => {
      window.setTimeout(() => window.close(), 150);
    });
  }
}

export const signInWithGoogle = () => signInWithProvider('google');
export const signInWithApple = () => signInWithProvider('apple');

/** Finishes a sign-in that came back to the phone app as com.zekimo.app://auth#access_token=… */
async function finishNativeSignIn(url: string): Promise<void> {
  if (!cloud || !url.startsWith(`${APP_SCHEME}://`)) return;
  const params = new URLSearchParams([url.split('#')[1] ?? '', (url.split('?')[1] ?? '').split('#')[0]].filter(Boolean).join('&'));
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  const code = params.get('code');
  if (access_token && refresh_token) await cloud.auth.setSession({ access_token, refresh_token });
  else if (code) await cloud.auth.exchangeCodeForSession(code);
  try {
    const { Browser } = await import('@capacitor/browser');
    await Browser.close();
  } catch {
    // Android closes the browser tab by itself
  }
}

if (cloud && isNativeApp) {
  void import('@capacitor/app')
    .then(({ App }) => App.addListener('appUrlOpen', ({ url }) => void finishNativeSignIn(url).catch(() => undefined)))
    .catch(() => undefined);
}

let appleCheck: Promise<boolean> | null = null;
/** True once "Sign in with Apple" is switched on in Supabase, so the button appears by itself. */
export function appleSignInAvailable(): Promise<boolean> {
  if (!cloud) return Promise.resolve(false);
  appleCheck ??= fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
    .then((res) => (res.ok ? res.json() : null))
    .then((settings: { external?: Record<string, boolean> } | null) => settings?.external?.apple === true)
    .catch(() => false);
  return appleCheck;
}

export async function signOut(): Promise<void> {
  if (!cloud) return;
  await cloud.auth.signOut();
}

export async function getSession(): Promise<Session | null> {
  if (!cloud) return null;
  const { data } = await cloud.auth.getSession();
  return data.session;
}

export function onSessionChange(cb: (session: Session | null) => void): () => void {
  if (!cloud) return () => undefined;
  const { data } = cloud.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}

// ---------------------------------------------------------------------------
// Progress sync (whole local workspace as one JSON blob per user — simple and enough for now)
// ---------------------------------------------------------------------------

export async function pushWorkspace(userId: string, workspace: unknown): Promise<void> {
  if (!cloud) return;
  const { error } = await cloud
    .from('user_workspaces')
    .upsert({ user_id: userId, data: workspace, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function pullWorkspace(userId: string): Promise<unknown | null> {
  if (!cloud) return null;
  const { data, error } = await cloud
    .from('user_workspaces')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as { data: unknown } | null)?.data ?? null;
}

// ---------------------------------------------------------------------------
// Community decks
// ---------------------------------------------------------------------------

export type PublishStatus = 'pending' | 'published' | 'rejected' | 'hidden';

export interface CommunityDeck {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  description: string;
  direction: string;
  level: string;
  cover_url: string | null;
  cards: Array<{ front: string; back: string; image_url?: string | null; choices?: string[] }>;
  status: PublishStatus;
  report_count: number;
  rating_avg?: number;
  rating_count?: number;
  add_count?: number;
  source?: 'original' | 'ai' | 'anki';
  created_at: string;
}

async function uploadCover(userId: string, deckId: string, dataUrl: string): Promise<string> {
  const client = requireCloud();
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${userId}/${deckId}.jpg`;
  const { error } = await client.storage
    .from(COVER_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  return client.storage.from(COVER_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Puts a card picture (data URL or IndexedDB-backed URL) in the public card-images bucket. */
async function uploadCardImage(userId: string, deckId: string, index: number, dataUrl: string): Promise<string | null> {
  try {
    const client = requireCloud();
    const blob = await (await fetch(dataUrl)).blob();
    if (blob.size > 500_000) return null;
    const type = ['image/png', 'image/webp'].includes(blob.type) ? blob.type : 'image/jpeg';
    const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const safeDeck = deckId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const path = `${userId}/${safeDeck}/${index}.${ext}`;
    const { error } = await client.storage.from(CARD_IMAGE_BUCKET).upload(path, blob, { contentType: type, upsert: true });
    if (error) return null;
    return client.storage.from(CARD_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

/** A card on its way to the community: `image` may be a local data URL that still needs uploading. */
export interface PublishCard {
  front: string;
  back: string;
  image?: string | null;
  choices?: string[];
}

/**
 * Sends a deck for review. It starts as "pending" and only becomes visible to everyone
 * once a moderator marks it "published". The person has confirmed they may share it.
 */
export async function submitDeckForReview(
  deck: VocabularyDeck,
  cards: PublishCard[],
  ownerName: string,
): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  if (!session) throw new Error('Sign in to publish decks.');
  const userId = session.user.id;

  const coverUrl = deck.cover_image ? await uploadCover(userId, deck.id, deck.cover_image) : null;

  const uploaded: CommunityDeck['cards'] = [];
  for (let i = 0; i < Math.min(cards.length, 500); i++) {
    const c = cards[i];
    let imageUrl: string | null = null;
    if (c.image?.startsWith('data:')) imageUrl = await uploadCardImage(userId, deck.id, i, c.image);
    else if (c.image && /^https?:/.test(c.image)) imageUrl = c.image;
    uploaded.push({
      front: c.front,
      back: c.back,
      ...(imageUrl ? { image_url: imageUrl } : {}),
      ...(c.choices?.length ? { choices: c.choices.slice(0, 3) } : {}),
    });
  }

  const { error } = await client.from('community_decks').upsert({
    // Prefixed with the user id so two people's local deck ids can never collide
    id: `${userId}:${deck.id}`,
    owner_id: userId,
    owner_name: ownerName,
    title: deck.title,
    description: deck.description,
    direction: deck.direction,
    level: deck.cefr_level,
    cover_url: coverUrl,
    cards: uploaded,
    status: 'pending',
    source: deck.imported_from ?? 'original',
    rights_confirmed: true,
  });
  if (error) throw error;
}

export type CommunitySort = 'top' | 'popular' | 'new';

/** Published decks, searchable by title and description. */
export async function fetchCommunityDecks(
  opts: { search?: string; sort?: CommunitySort; limit?: number } = {},
): Promise<CommunityDeck[]> {
  if (!cloud) return [];
  let q = cloud.from('community_decks').select('*').eq('status', 'published');
  const term = opts.search?.trim().replace(/[%_,()]/g, ' ').trim();
  if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  if (opts.sort === 'top') q = q.order('rating_avg', { ascending: false }).order('rating_count', { ascending: false });
  else if (opts.sort === 'popular') q = q.order('add_count', { ascending: false });
  q = q.order('created_at', { ascending: false }).limit(opts.limit ?? 60);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as CommunityDeck[];
}

/** Bumps the "added" counter (works for guests too). */
export async function countDeckAdd(deckId: string): Promise<void> {
  if (!cloud) return;
  await cloud.rpc('count_deck_add', { p_deck_id: deckId });
}

export type ReportReason = 'wrong' | 'copyright' | 'spam' | 'offensive' | 'other';

/** Anyone signed in can flag a deck; the database hides it automatically after enough reports. */
export async function reportDeck(deckId: string, reason: string): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  if (!session) throw new Error('Sign in to report decks.');
  const { error } = await client
    .from('deck_reports')
    .insert({ deck_id: deckId, reporter_id: session.user.id, reason: reason.slice(0, 500) });
  if (error) {
    if (error.code === '23505') throw new Error('You already reported this deck. Thanks!');
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Ratings (1–5 stars with an optional short review)
// ---------------------------------------------------------------------------

export interface DeckRating {
  deck_id: string;
  user_id: string;
  stars: number;
  review: string;
  updated_at: string;
}

export async function rateDeck(deckId: string, stars: number, review: string): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  if (!session) throw new Error('Sign in to rate decks.');
  const { error } = await client.from('deck_ratings').upsert(
    {
      deck_id: deckId,
      user_id: session.user.id,
      stars: Math.min(5, Math.max(1, Math.round(stars))),
      review: review.trim().slice(0, 300),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'deck_id,user_id' },
  );
  if (error) {
    if (error.code === '42501') throw new Error('You can’t rate your own deck.');
    throw error;
  }
}

export async function fetchMyRating(deckId: string): Promise<DeckRating | null> {
  if (!cloud) return null;
  const session = await getSession();
  if (!session) return null;
  const { data } = await cloud
    .from('deck_ratings')
    .select('*')
    .eq('deck_id', deckId)
    .eq('user_id', session.user.id)
    .maybeSingle();
  return (data as DeckRating | null) ?? null;
}

export async function fetchDeckReviews(deckId: string): Promise<DeckRating[]> {
  if (!cloud) return [];
  const { data } = await cloud
    .from('deck_ratings')
    .select('*')
    .eq('deck_id', deckId)
    .neq('review', '')
    .order('updated_at', { ascending: false })
    .limit(20);
  return (data ?? []) as DeckRating[];
}

// ---------------------------------------------------------------------------
// Profile, feedback, usage days, account deletion
// ---------------------------------------------------------------------------

export interface CloudProfile {
  id: string;
  role: 'member' | 'moderator' | 'admin';
  plan: 'free' | 'premium';
  premium_until: string | null;
}

export async function fetchMyProfile(): Promise<CloudProfile | null> {
  if (!cloud) return null;
  const session = await getSession();
  if (!session) return null;
  const { data } = await cloud.from('profiles').select('id, role, plan, premium_until').eq('id', session.user.id).maybeSingle();
  return (data as CloudProfile | null) ?? null;
}

/** A random id for this browser, so usage numbers don't need any personal data. */
export function deviceId(): string {
  const KEY = 'osmo_device_id_v1';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '');
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return 'unknown-device';
  }
}

/** Notes that the app was opened today (once per day per device). */
export async function logActivityDay(): Promise<void> {
  if (!cloud) return;
  const day = new Date().toISOString().slice(0, 10);
  const KEY = 'osmo_activity_logged_v1';
  try {
    if (localStorage.getItem(KEY) === day) return;
  } catch {
    /* ignore */
  }
  const session = await getSession();
  const { error } = await cloud
    .from('activity_days')
    .upsert({ device_id: deviceId(), day, user_id: session?.user.id ?? null }, { onConflict: 'device_id,day', ignoreDuplicates: true });
  if (!error) {
    try {
      localStorage.setItem(KEY, day);
    } catch {
      /* ignore */
    }
  }
}

export type FeedbackKind = 'idea' | 'bug' | 'content' | 'other';

export async function sendFeedback(kind: FeedbackKind, message: string, page: string): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  const { error } = await client.from('feedback').insert({
    kind,
    message: message.trim().slice(0, 2000),
    page: page.slice(0, 60),
    device_id: deviceId(),
    user_id: session?.user.id ?? null,
  });
  if (error) throw error;
}

/** Deletes the account and everything tied to it (pictures, decks, ratings, synced progress). */
export async function deleteMyAccount(): Promise<void> {
  const client = requireCloud();
  const session = await getSession();
  if (!session) throw new Error('Not signed in.');
  const uid = session.user.id;
  // Pictures live in storage and have to be removed through the Storage API
  for (const bucket of [COVER_BUCKET, CARD_IMAGE_BUCKET]) {
    try {
      const { data: top } = await client.storage.from(bucket).list(uid, { limit: 1000 });
      const paths: string[] = [];
      for (const item of top ?? []) {
        if (item.id) paths.push(`${uid}/${item.name}`);
        else {
          const { data: inner } = await client.storage.from(bucket).list(`${uid}/${item.name}`, { limit: 1000 });
          for (const f of inner ?? []) paths.push(`${uid}/${item.name}/${f.name}`);
        }
      }
      if (paths.length) await client.storage.from(bucket).remove(paths);
    } catch {
      /* keep going: the account itself matters most */
    }
  }
  const { error } = await client.rpc('delete_my_account');
  if (error) throw error;
  await client.auth.signOut();
}

// ---------------------------------------------------------------------------
// Moderation (moderators and admins only; the database enforces this)
// ---------------------------------------------------------------------------

export async function fetchDecksByStatus(status: PublishStatus): Promise<CommunityDeck[]> {
  if (!cloud) return [];
  const { data, error } = await cloud
    .from('community_decks')
    .select('*')
    .eq('status', status)
    .order('updated_at', { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as CommunityDeck[];
}

export async function setDeckStatus(deckId: string, status: PublishStatus): Promise<void> {
  const { error } = await requireCloud().from('community_decks').update({ status }).eq('id', deckId);
  if (error) throw error;
}

export interface DeckReportRow {
  id: number;
  deck_id: string;
  reason: string;
  created_at: string;
}

export async function fetchDeckReports(deckId: string): Promise<DeckReportRow[]> {
  if (!cloud) return [];
  const { data } = await cloud
    .from('deck_reports')
    .select('id, deck_id, reason, created_at')
    .eq('deck_id', deckId)
    .order('created_at', { ascending: false });
  return (data ?? []) as DeckReportRow[];
}

export interface FeedbackRow {
  id: number;
  kind: FeedbackKind;
  message: string;
  page: string;
  done: boolean;
  created_at: string;
}

export async function fetchFeedback(): Promise<FeedbackRow[]> {
  if (!cloud) return [];
  const { data, error } = await cloud
    .from('feedback')
    .select('id, kind, message, page, done, created_at')
    .eq('done', false)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as FeedbackRow[];
}

export async function closeFeedback(id: number): Promise<void> {
  const { error } = await requireCloud().from('feedback').update({ done: true }).eq('id', id);
  if (error) throw error;
}

export interface UsageStats {
  today: number;
  last7: number;
  last30: number;
  new7: number;
  accounts: number;
  premium: number;
  week1_return: number | null;
  daily: Array<{ day: string; devices: number }>;
  pending_decks: number;
  hidden_decks: number;
  open_feedback: number;
}

export async function fetchUsageStats(): Promise<UsageStats | null> {
  if (!cloud) return null;
  const { data, error } = await cloud.rpc('usage_stats');
  if (error) throw error;
  return data as UsageStats;
}
