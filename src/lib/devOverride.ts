import type {
  CodeRedemptionRecord,
  DevAuditLogRow,
  DevDashboardData,
  DevRedeemCodeRow,
  NormalRedeemResponse,
} from './progressionApi';

const DEV_SWITCH_KEY = 'osmo_dev_mode_override_v1';
const DEV_SANDBOX_KEY = 'osmo_dev_sandbox_v1';

/**
 * Returns true ONLY in explicitly enabled development / non-production preview environments.
 * - Always FALSE on zekimo.com production hosts.
 * - Always FALSE in default Vite production builds (`npm run build` without explicit env opt-in).
 * - Never weakens Supabase RLS or production authentication.
 */
export function isDevOverrideEnvironment(): boolean {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host === 'zekimo.com' || host.endsWith('.zekimo.com')) {
      return false;
    }
  }
  const env = import.meta.env as Record<string, unknown>;
  return Boolean(env.DEV === true || env.VITE_ENABLE_DEV_OVERRIDE === 'true');
}

export function loadDevModeOverride(): boolean {
  if (!isDevOverrideEnvironment() || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(DEV_SWITCH_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveDevModeOverride(enabled: boolean): boolean {
  if (!isDevOverrideEnvironment() || typeof localStorage === 'undefined') return false;
  try {
    if (enabled) localStorage.setItem(DEV_SWITCH_KEY, 'true');
    else localStorage.removeItem(DEV_SWITCH_KEY);
    return enabled;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Isolated Development Sandbox (used ONLY when testing without live Supabase auth)
// Never touches real backend tables or production user progression records.
// ---------------------------------------------------------------------------

interface SandboxCode extends DevRedeemCodeRow {
  normalizedCode: string;
}

interface DevSandboxState {
  lifetimeXp: number;
  manualRewardUnlocks: string[];
  maxXpEnabled: boolean;
  maxXpTarget: number;
  maxXpCode: string;
  codes: SandboxCode[];
  redemptions: CodeRedemptionRecord[];
  auditLogs: DevAuditLogRow[];
  nextId: number;
}

function defaultSandboxState(): DevSandboxState {
  const now = new Date().toISOString();
  return {
    lifetimeXp: 0,
    manualRewardUnlocks: [],
    maxXpEnabled: true,
    maxXpTarget: 10000,
    maxXpCode: 'DEV-MAX-XP',
    codes: [
      {
        id: 'sbx-1',
        normalizedCode: 'ZEKIMO100',
        code_preview: 'ZEKIMO100',
        xp_reward: 100,
        max_uses: 500,
        uses_count: 0,
        single_use_per_user: true,
        expires_at: null,
        active: true,
        created_at: now,
      },
      {
        id: 'sbx-2',
        normalizedCode: 'WELCOME250',
        code_preview: 'WELCOME250',
        xp_reward: 250,
        max_uses: 250,
        uses_count: 0,
        single_use_per_user: true,
        expires_at: null,
        active: true,
        created_at: now,
      },
      {
        id: 'sbx-3',
        normalizedCode: 'COMMUNITY500',
        code_preview: 'COMMUNITY500',
        xp_reward: 500,
        max_uses: 100,
        uses_count: 0,
        single_use_per_user: true,
        expires_at: null,
        active: true,
        created_at: now,
      },
      {
        id: 'sbx-4',
        normalizedCode: 'SPECIAL1000',
        code_preview: 'SPECIAL1000',
        xp_reward: 1000,
        max_uses: 50,
        uses_count: 0,
        single_use_per_user: true,
        expires_at: null,
        active: true,
        created_at: now,
      },
    ],
    redemptions: [],
    auditLogs: [],
    nextId: 10,
  };
}

function readSandbox(): DevSandboxState {
  if (typeof localStorage === 'undefined') return defaultSandboxState();
  try {
    const raw = localStorage.getItem(DEV_SANDBOX_KEY);
    if (!raw) return defaultSandboxState();
    const parsed = JSON.parse(raw) as Partial<DevSandboxState>;
    return { ...defaultSandboxState(), ...parsed };
  } catch {
    return defaultSandboxState();
  }
}

function writeSandbox(state: DevSandboxState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(DEV_SANDBOX_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

function normalizeCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

function pushAudit(
  state: DevSandboxState,
  action: string,
  payload: Record<string, unknown>,
  targetUserId = 'dev-sandbox-user',
) {
  state.auditLogs.unshift({
    id: state.nextId++,
    actor_id: 'dev-sandbox-admin',
    action,
    target_user_id: targetUserId,
    payload,
    created_at: new Date().toISOString(),
  });
  state.auditLogs = state.auditLogs.slice(0, 60);
}

export function resetDevSandbox(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(DEV_SANDBOX_KEY);
}

export function sandboxGetDashboard(currentXp: number): DevDashboardData {
  const s = readSandbox();
  return {
    inspected: {
      user_id: 'dev-sandbox-user',
      lifetime_xp: Math.max(s.lifetimeXp, currentXp),
      manual_reward_unlocks: s.manualRewardUnlocks,
      updated_at: new Date().toISOString(),
    },
    max_xp_code: {
      configured: true,
      enabled: s.maxXpEnabled,
      max_xp: s.maxXpTarget,
    },
    codes: s.codes.map(({ normalizedCode: _omit, ...rest }) => rest),
    redemptions: s.redemptions,
    audit_logs: s.auditLogs,
  };
}

export function sandboxGetRedemptions(): CodeRedemptionRecord[] {
  return readSandbox().redemptions;
}

export function sandboxRedeemXpCode(rawCode: string, currentXp: number): NormalRedeemResponse {
  const s = readSandbox();
  const norm = normalizeCode(rawCode);
  const entry = s.codes.find((c) => c.normalizedCode === norm);
  if (!entry || !entry.active) {
    throw new Error('INVALID_CODE');
  }
  if (entry.expires_at && new Date(entry.expires_at).getTime() <= Date.now()) {
    throw new Error('CODE_EXPIRED');
  }
  if (entry.max_uses !== null && entry.uses_count >= entry.max_uses) {
    throw new Error('CODE_LIMIT_REACHED');
  }
  if (
    entry.single_use_per_user &&
    s.redemptions.some((r) => r.code_preview === entry.code_preview)
  ) {
    throw new Error('ALREADY_REDEEMED');
  }

  entry.uses_count += 1;
  s.lifetimeXp = Math.max(s.lifetimeXp, currentXp) + entry.xp_reward;
  s.redemptions.unshift({
    id: s.nextId++,
    user_id: 'dev-sandbox-user',
    code_preview: entry.code_preview,
    xp_awarded: entry.xp_reward,
    redeemed_at: new Date().toISOString(),
  });
  writeSandbox(s);

  return {
    xp_awarded: entry.xp_reward,
    new_lifetime_xp: s.lifetimeXp,
    code_preview: entry.code_preview,
  };
}

export function sandboxGrantXp(amount: number, reason: string, currentXp: number) {
  const s = readSandbox();
  const clean = Math.max(1, Math.round(amount));
  s.lifetimeXp = Math.max(s.lifetimeXp, currentXp) + clean;
  pushAudit(s, 'sandbox_grant_xp', { amount: clean, new_xp: s.lifetimeXp, reason });
  writeSandbox(s);
  return { user_id: 'dev-sandbox-user', lifetime_xp: s.lifetimeXp };
}

export function sandboxRemoveXp(amount: number, reason: string, currentXp: number) {
  const s = readSandbox();
  const clean = Math.max(1, Math.round(amount));
  s.lifetimeXp = Math.max(0, currentXp - clean);
  pushAudit(s, 'sandbox_remove_xp', { amount: clean, new_xp: s.lifetimeXp, reason });
  writeSandbox(s);
  return { user_id: 'dev-sandbox-user', lifetime_xp: s.lifetimeXp };
}

export function sandboxUnlockReward(rewardId: string, reason: string) {
  const s = readSandbox();
  if (!s.manualRewardUnlocks.includes(rewardId)) {
    s.manualRewardUnlocks.push(rewardId);
  }
  pushAudit(s, 'sandbox_unlock_reward', { reward_id: rewardId, reason });
  writeSandbox(s);
  return { user_id: 'dev-sandbox-user', manual_reward_unlocks: [...s.manualRewardUnlocks] };
}

export function sandboxRedeemMaxXp(rawCode: string, allRewardIds: string[]) {
  const s = readSandbox();
  if (!s.maxXpEnabled) throw new Error('MAX_XP_CODE_DISABLED');
  if (normalizeCode(rawCode) !== normalizeCode(s.maxXpCode)) {
    throw new Error('INVALID_MAX_XP_CODE');
  }
  s.lifetimeXp = Math.max(s.lifetimeXp, s.maxXpTarget);
  s.manualRewardUnlocks = Array.from(new Set([...s.manualRewardUnlocks, ...allRewardIds]));
  pushAudit(s, 'sandbox_redeem_max_xp', {
    new_lifetime_xp: s.lifetimeXp,
    unlocked_count: s.manualRewardUnlocks.length,
  });
  writeSandbox(s);
  return { lifetime_xp: s.lifetimeXp, manual_reward_unlocks: [...s.manualRewardUnlocks] };
}

export function sandboxManageMaxXp(enabled: boolean, maxXp: number, newCode?: string) {
  const s = readSandbox();
  s.maxXpEnabled = enabled;
  s.maxXpTarget = Math.max(10000, Math.round(maxXp || 10000));
  let rotated = false;
  if (newCode && newCode.trim().length >= 6) {
    s.maxXpCode = newCode.trim().toUpperCase();
    rotated = true;
  }
  pushAudit(s, 'sandbox_manage_max_xp', { enabled: s.maxXpEnabled, max_xp: s.maxXpTarget, rotated });
  writeSandbox(s);
  return { enabled: s.maxXpEnabled, max_xp: s.maxXpTarget, rotated };
}

export function sandboxCreateCode(params: {
  customCode?: string;
  xpReward: number;
  maxUses: number | null;
  expiresAt: string | null;
  singleUsePerUser?: boolean;
}) {
  const s = readSandbox();
  const raw =
    params.customCode?.trim().toUpperCase() ||
    `ZKM-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const norm = normalizeCode(raw);
  if (s.codes.some((c) => c.normalizedCode === norm)) {
    throw new Error('Code already exists in sandbox.');
  }
  const id = `sbx-${s.nextId++}`;
  const row: SandboxCode = {
    id,
    normalizedCode: norm,
    code_preview: raw,
    xp_reward: Math.max(1, Math.round(params.xpReward)),
    max_uses: params.maxUses,
    uses_count: 0,
    single_use_per_user: params.singleUsePerUser ?? true,
    expires_at: params.expiresAt,
    active: true,
    created_at: new Date().toISOString(),
  };
  s.codes.unshift(row);
  pushAudit(s, 'sandbox_create_code', { code_preview: raw, xp_reward: row.xp_reward });
  writeSandbox(s);
  return {
    id,
    code: raw,
    code_preview: raw,
    xp_reward: row.xp_reward,
    max_uses: row.max_uses,
    single_use_per_user: row.single_use_per_user,
    expires_at: row.expires_at,
  };
}

export function sandboxUpdateCode(params: {
  codeId: string;
  xpReward?: number;
  maxUses?: number | null;
  clearMaxUses?: boolean;
  expiresAt?: string | null;
  clearExpiresAt?: boolean;
  active?: boolean;
}) {
  const s = readSandbox();
  const row = s.codes.find((c) => c.id === params.codeId);
  if (!row) throw new Error('INVALID_CODE');
  if (params.xpReward !== undefined) row.xp_reward = Math.max(1, Math.round(params.xpReward));
  if (params.clearMaxUses) row.max_uses = null;
  else if (params.maxUses !== undefined) row.max_uses = params.maxUses;
  if (params.clearExpiresAt) row.expires_at = null;
  else if (params.expiresAt !== undefined) row.expires_at = params.expiresAt;
  if (params.active !== undefined) row.active = params.active;
  pushAudit(s, 'sandbox_update_code', { code_preview: row.code_preview, active: row.active });
  writeSandbox(s);
  return row;
}
