import { beforeEach, describe, expect, it } from 'vitest';
import {
  ONBOARDED_KEY,
  ONBOARDING_PROMPT_SEEN_KEY,
  ONBOARDING_PROMPT_TTL_MS,
  extendOnboardingPrompt,
  getOnboardingPromptRemainingMs,
  markOnboarded,
  needsOnboarding,
} from '../lib/onboardingState';

function mockLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  });
  return store;
}

describe('First-visit onboarding prompt lifecycle', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = mockLocalStorage();
  });

  it('shows the prompt for the full TTL on first visit and counts down remaining time', () => {
    expect(needsOnboarding()).toBe(true);

    const t0 = 1_700_000_000_000;
    expect(getOnboardingPromptRemainingMs(t0)).toBe(ONBOARDING_PROMPT_TTL_MS);
    expect(store.get(ONBOARDING_PROMPT_SEEN_KEY)).toBe(String(t0));

    expect(getOnboardingPromptRemainingMs(t0 + 15_000)).toBe(ONBOARDING_PROMPT_TTL_MS - 15_000);
    expect(needsOnboarding()).toBe(true);
  });

  it('auto-dismisses and marks onboarded once ignored past the TTL', () => {
    const t0 = 1_700_000_000_000;
    expect(getOnboardingPromptRemainingMs(t0)).toBe(ONBOARDING_PROMPT_TTL_MS);

    expect(getOnboardingPromptRemainingMs(t0 + ONBOARDING_PROMPT_TTL_MS)).toBe(0);
    expect(needsOnboarding()).toBe(false);
    expect(store.get(ONBOARDED_KEY)).toBe('1');
    expect(store.has(ONBOARDING_PROMPT_SEEN_KEY)).toBe(false);
  });

  it('stays hidden once markOnboarded is called', () => {
    const t0 = 1_700_000_000_000;
    expect(getOnboardingPromptRemainingMs(t0)).toBe(ONBOARDING_PROMPT_TTL_MS);
    markOnboarded();
    expect(needsOnboarding()).toBe(false);
    expect(getOnboardingPromptRemainingMs(t0 + 1_000)).toBe(0);
  });

  it('pauses the auto-hide countdown while the tutorial modal is open', () => {
    const t0 = 1_700_000_000_000;
    expect(getOnboardingPromptRemainingMs(t0)).toBe(ONBOARDING_PROMPT_TTL_MS);

    // User opens the tutorial after 10s, stays in it for 60s, then closes it early
    extendOnboardingPrompt(60_000);
    expect(getOnboardingPromptRemainingMs(t0 + 70_000)).toBe(ONBOARDING_PROMPT_TTL_MS - 10_000);
    expect(needsOnboarding()).toBe(true);
  });
});
