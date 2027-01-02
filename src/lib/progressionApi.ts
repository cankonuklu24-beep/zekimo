import { cloud, formatAuthError } from './cloud';

export interface CodeRedemptionRecord {
  id: number;
  user_id?: string;
  code_preview: string;
  xp_awarded: number;
  redeemed_at: string;
}

export interface ServerProgressionState {
  authenticated: boolean;
  is_developer: boolean;
  lifetime_xp: number;
  manual_reward_unlocks: string[];
  dashboard_layout: unknown | null;
  redemptions: CodeRedemptionRecord[];
}

export interface NormalRedeemResponse {
  xp_awarded: number;
  new_lifetime_xp: number;
  code_preview: string;
}

export interface DevRedeemCodeRow {
  id: string;
  code_preview: string;
  xp_reward: number;
  max_uses: number | null;
  uses_count: number;
  single_use_per_user: boolean;
  expires_at: string | null;
  active: boolean;
  created_at: string;
}

export interface DevAuditLogRow {
  id: number;
  actor_id: string;
  action: string;
  target_user_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface DevDashboardData {
  inspected: {
    user_id: string;
    lifetime_xp: number;
    manual_reward_unlocks: string[];
    updated_at: string;
  };
  max_xp_code: {
    configured: boolean;
    enabled: boolean;
    max_xp: number;
  };
  codes: DevRedeemCodeRow[];
  redemptions: CodeRedemptionRecord[];
  audit_logs: DevAuditLogRow[];
}

export function translateProgressionError(err: unknown, uiLang: 'en' | 'tr'): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('AUTH_REQUIRED')) {
    return uiLang === 'tr'
      ? 'Bu işlem için önce Zekimo hesabınla giriş yapmalısın.'
      : 'Please sign in with your Zekimo account first.';
  }
  if (msg.includes('INVALID_DEV_CODE')) {
    return uiLang === 'tr'
      ? 'Geliştirici erişim kodu doğrulanamadı.'
      : 'Developer access code could not be verified.';
  }
  if (msg.includes('INVALID_MAX_XP_CODE')) {
    return uiLang === 'tr'
      ? 'MAX XP geliştirici kodu geçersiz.'
      : 'MAX XP developer code is invalid.';
  }
  if (msg.includes('MAX_XP_CODE_DISABLED')) {
    return uiLang === 'tr'
      ? 'MAX XP geliştirici kodu şu anda pasif durumda.'
      : 'The MAX XP developer code is currently disabled.';
  }
  if (msg.includes('INVALID_CODE')) {
    return uiLang === 'tr'
      ? 'Geçersiz veya pasif kod.'
      : 'Invalid or inactive redeem code.';
  }
  if (msg.includes('CODE_EXPIRED')) {
    return uiLang === 'tr'
      ? 'Bu kodun son kullanma tarihi dolmuş.'
      : 'This redeem code has expired.';
  }
  if (msg.includes('CODE_LIMIT_REACHED')) {
    return uiLang === 'tr'
      ? 'Bu kod maksimum kullanım limitine ulaşmış.'
      : 'This redeem code has reached its redemption limit.';
  }
  if (msg.includes('ALREADY_REDEEMED')) {
    return uiLang === 'tr'
      ? 'Bu kodu daha önce kullandın.'
      : 'You have already redeemed this code.';
  }
  if (msg.includes('FORBIDDEN')) {
    return uiLang === 'tr'
      ? 'Bu işlem için sunucu tarafından doğrulanmış geliştirici yetkisi gerekiyor.'
      : 'Server-verified developer authorization is required for this action.';
  }
  if (msg.includes('CONFIRMATION_REQUIRED')) {
    return uiLang === 'tr'
      ? 'XP azaltma işlemi için açık onay gerekli.'
      : 'Explicit confirmation is required before removing XP.';
  }
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('fetch')) {
    return formatAuthError(err, uiLang);
  }
  return msg || (uiLang === 'tr' ? 'İşlem tamamlanamadı.' : 'Request could not be completed.');
}

/**
 * Fetches server-authoritative progression state, developer authorization,
 * redemption history, and cloud dashboard grid layout.
 */
export async function fetchServerProgressionState(): Promise<ServerProgressionState | null> {
  if (!cloud) return null;
  try {
    const { data, error } = await cloud.rpc('get_my_progression_state');
    if (error || !data) return null;
    return data as ServerProgressionState;
  } catch {
    return null;
  }
}

/**
 * Normal user XP code redemption (Settings -> Redeem Code).
 * Strictly separated from developer activation and MAX XP developer codes.
 */
export async function redeemXpCode(rawCode: string): Promise<NormalRedeemResponse> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('redeem_xp_code', {
    p_code: rawCode.trim(),
  });
  if (error) throw new Error(error.message);
  return data as NormalRedeemResponse;
}

/**
 * Separate hidden Developer Access activation RPC.
 * Secret hash lives exclusively in Supabase (`developer_secrets`); zero frontend secrets.
 */
export async function activateDeveloperAccess(rawCode: string): Promise<{ is_developer: boolean }> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('activate_developer_access', {
    p_code: rawCode.trim(),
  });
  if (error) throw new Error(error.message);
  return data as { is_developer: boolean };
}

/**
 * Special MAX XP Developer Code RPC — restricted strictly to server-verified developers.
 */
export async function redeemMaxXpDeveloperCode(
  rawCode: string,
  allRewardIds: string[],
): Promise<{ lifetime_xp: number; manual_reward_unlocks: string[] }> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('redeem_max_xp_developer_code', {
    p_code: rawCode.trim(),
    p_all_reward_ids: allRewardIds,
  });
  if (error) throw new Error(error.message);
  return data as { lifetime_xp: number; manual_reward_unlocks: string[] };
}

export async function saveCloudDashboardLayout(layout: unknown[]): Promise<void> {
  if (!cloud) return;
  try {
    await cloud.rpc('save_my_dashboard_layout', { p_layout: layout });
  } catch {
    // Offline or unauthenticated: localStorage still persists locally
  }
}

export async function fetchDevDashboardData(targetUserId?: string): Promise<DevDashboardData> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_dashboard_data', {
    p_target_user: targetUserId?.trim() || null,
  });
  if (error) throw new Error(error.message);
  return data as DevDashboardData;
}

export async function devGrantXp(
  targetUserId: string,
  amount: number,
  reason: string,
): Promise<{ user_id: string; lifetime_xp: number }> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_grant_xp', {
    p_target_user: targetUserId.trim(),
    p_amount: Math.round(amount),
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
  return data as { user_id: string; lifetime_xp: number };
}

export async function devRemoveXp(
  targetUserId: string,
  amount: number,
  reason: string,
  confirmed: boolean,
): Promise<{ user_id: string; lifetime_xp: number }> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_remove_xp', {
    p_target_user: targetUserId.trim(),
    p_amount: Math.round(amount),
    p_reason: reason.trim(),
    p_confirmed: confirmed,
  });
  if (error) throw new Error(error.message);
  return data as { user_id: string; lifetime_xp: number };
}

export async function devUnlockReward(
  targetUserId: string,
  rewardId: string,
  reason: string,
): Promise<{ user_id: string; manual_reward_unlocks: string[] }> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_unlock_reward', {
    p_target_user: targetUserId.trim(),
    p_reward_id: rewardId.trim(),
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
  return data as { user_id: string; manual_reward_unlocks: string[] };
}

export async function devCreateRedeemCode(params: {
  customCode?: string;
  xpReward: number;
  maxUses: number | null;
  expiresAt: string | null;
  singleUsePerUser?: boolean;
}): Promise<{
  id: string;
  code: string;
  code_preview: string;
  xp_reward: number;
  max_uses: number | null;
  single_use_per_user: boolean;
  expires_at: string | null;
}> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_create_redeem_code', {
    p_code: params.customCode?.trim() || null,
    p_xp_reward: Math.round(params.xpReward),
    p_max_uses: params.maxUses,
    p_expires_at: params.expiresAt,
    p_single_use_per_user: params.singleUsePerUser ?? true,
  });
  if (error) throw new Error(error.message);
  return data as {
    id: string;
    code: string;
    code_preview: string;
    xp_reward: number;
    max_uses: number | null;
    single_use_per_user: boolean;
    expires_at: string | null;
  };
}

export async function devUpdateRedeemCode(params: {
  codeId: string;
  xpReward?: number;
  maxUses?: number | null;
  clearMaxUses?: boolean;
  expiresAt?: string | null;
  clearExpiresAt?: boolean;
  active?: boolean;
}): Promise<DevRedeemCodeRow> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_update_redeem_code', {
    p_code_id: params.codeId,
    p_xp_reward: params.xpReward ?? null,
    p_max_uses: params.maxUses ?? null,
    p_clear_max_uses: params.clearMaxUses ?? false,
    p_expires_at: params.expiresAt ?? null,
    p_clear_expires_at: params.clearExpiresAt ?? false,
    p_active: params.active ?? null,
  });
  if (error) throw new Error(error.message);
  return data as DevRedeemCodeRow;
}

export async function devManageMaxXpCode(params: {
  enabled: boolean;
  maxXp?: number;
  newCode?: string;
}): Promise<{ enabled: boolean; max_xp: number; rotated: boolean }> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_manage_max_xp_code', {
    p_enabled: params.enabled,
    p_max_xp: params.maxXp ?? 10000,
    p_new_code: params.newCode?.trim() || null,
  });
  if (error) throw new Error(error.message);
  return data as { enabled: boolean; max_xp: number; rotated: boolean };
}
