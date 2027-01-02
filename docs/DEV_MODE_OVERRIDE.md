# Zekimo — Temporary Development-Only Developer Mode Override

This document describes the isolated, development-only **Developer Mode** switch under **Settings → Developer Mode**, built so you can test the Developer Panel and Redeem Code UI while authentication is unavailable.

## Security Guarantees

- **Disabled by default in production builds:** `isDevOverrideEnvironment()` in `src/lib/devOverride.ts` evaluates to `false` unless `import.meta.env.DEV === true` (local `vite` dev server) **or** `VITE_ENABLE_DEV_OVERRIDE === 'true'` is explicitly set at build time.
- **Hard-blocked on production domains:** Even if misconfigured, `isDevOverrideEnvironment()` always returns `false` on `zekimo.com` and `*.zekimo.com`, and `.github/workflows/deploy-pages.yml` forces `VITE_ENABLE_DEV_OVERRIDE=false` whenever `SITE_DOMAIN` is set.
- **Zero backend bypass:** The switch never weakens Supabase Row Level Security (RLS), `public.is_developer()`, or normal server-side Redeem Code validation.
- **Isolated local sandbox:** When testing without an authenticated Supabase session, all Developer Panel & Redeem Code actions write strictly to `localStorage` under `osmo_dev_sandbox_v1` (with pre-seeded test codes `ZEKIMO100`, `WELCOME250`, `COMMUNITY500`, `SPECIAL1000`, and sandbox MAX XP code `DEV-MAX-XP`). Real Supabase user progression records are never modified.

## How to Enable (Development / Preview Only)

1. **Local development (`npm run dev`):** Enabled automatically (`import.meta.env.DEV === true`).
2. **Non-production GitHub Pages preview fork:** Set the repository Actions variable `VITE_ENABLE_DEV_OVERRIDE` to `true` under **Settings → Secrets and variables → Actions → Variables** and redeploy.

## How to Disable

1. Set `VITE_ENABLE_DEV_OVERRIDE` to `false` (or delete the repository Actions variable) and redeploy.
2. In the browser UI, turn off **Settings → Developer Mode** (or click **Reset Sandbox** inside the Developer Panel to clear isolated local test data).
