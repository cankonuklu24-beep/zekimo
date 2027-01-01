export const ONBOARDED_KEY = 'osmo_onboarded_v1';
export const ONBOARDING_PROMPT_SEEN_KEY = 'osmo_onboarding_prompt_seen_v1';
/** How long the in-app tutorial prompt stays visible if a first-time visitor ignores it. */
export const ONBOARDING_PROMPT_TTL_MS = 45_000;

export function needsOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) !== '1';
  } catch {
    return false;
  }
}

export function markOnboarded() {
  try {
    localStorage.setItem(ONBOARDED_KEY, '1');
    localStorage.removeItem(ONBOARDING_PROMPT_SEEN_KEY);
  } catch {
    // ignore
  }
}

/**
 * Returns how many milliseconds the non-blocking tutorial card should stay visible for a
 * first-time visitor. Records the first-seen timestamp and automatically marks onboarding as
 * finished once the timeout expires so ignored prompts do not come back.
 */
export function getOnboardingPromptRemainingMs(now: number = Date.now()): number {
  if (!needsOnboarding()) return 0;
  try {
    const raw = localStorage.getItem(ONBOARDING_PROMPT_SEEN_KEY);
    const firstSeen = raw ? Number(raw) : NaN;
    if (!Number.isFinite(firstSeen) || firstSeen <= 0) {
      localStorage.setItem(ONBOARDING_PROMPT_SEEN_KEY, String(now));
      return ONBOARDING_PROMPT_TTL_MS;
    }
    const elapsed = Math.max(0, now - firstSeen);
    const remaining = ONBOARDING_PROMPT_TTL_MS - elapsed;
    if (remaining <= 0) {
      markOnboarded();
      return 0;
    }
    return remaining;
  } catch {
    return ONBOARDING_PROMPT_TTL_MS;
  }
}

/**
 * Shifts the recorded first-seen timestamp forward by `pauseMs` so time spent inside the
 * opened tutorial modal does not count against the auto-hide timeout if the user closes it early.
 */
export function extendOnboardingPrompt(pauseMs: number) {
  if (!needsOnboarding() || !Number.isFinite(pauseMs) || pauseMs <= 0) return;
  try {
    const raw = localStorage.getItem(ONBOARDING_PROMPT_SEEN_KEY);
    const firstSeen = raw ? Number(raw) : NaN;
    if (Number.isFinite(firstSeen) && firstSeen > 0) {
      localStorage.setItem(ONBOARDING_PROMPT_SEEN_KEY, String(firstSeen + pauseMs));
    }
  } catch {
    // ignore
  }
}
