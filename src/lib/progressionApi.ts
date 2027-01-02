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
  redemptions: CodeRedemptionRecord[];
}

export type RedeemCodeResponse =
  | {
      kind: 'developer_activated';
      is_developer: true;
    }
  | {
      kind: 'xp_awarded';
      xp_awarded: number;
      new_lifetime_xp: number;
      code_preview: string;
    };

export interface DevRedeemCodeRow {
  id: string;
  code_preview: string;
  xp_reward: number;
  max_uses: number | null;
  uses_count: number;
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
  codes: DevRedeemCodeRow[];
  redemptions: CodeRedemptionRecord[];
  audit_logs: DevAuditLogRow[];
}

export function translateProgressionError(err: unknown, uiLang: 'en' | 'tr'): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('AUTH_REQUIRED')) {
    return uiLang === 'tr'
      ? 'Kod kullanmak için önce Zekimo hesabınla giriş yapmalısın.'
      : 'Please sign in with your Zekimo account before redeeming a code.';
  }
  if (msg.includes('INVALID_CODE')) {
    return uiLang === 'tr'
      ? 'Geçersiz veya devre dışı bırakılmış kod.'
      : 'Invalid or inactive redeem code.';
  }
  if (msg.includes('CODE_EXPIRED')) {
    return uiLang === 'tr'
      ? 'Bu kodun süresi dolmuş.'
      : 'This redeem code has expired.';
  }
  if (msg.includes('CODE_LIMIT_REACHED')) {
    return uiLang === 'tr'
      ? 'Bu kod maksimum kullanım limitine ulaşmış.'
      : 'This redeem code has reached its redemption limit.';
  }
  if (msg.includes('ALREADY_REDEEMED')) {
    return uiLang === 'tr'
      ? 'Bu tek kullanımlık kodu zaten kullandın.'
      : 'You have already redeemed this single-use code.';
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
 * Fetches server-authoritative progression state & developer authorization.
 * Never trusts any frontend-only developer flag.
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
 * Submits a user-entered code to the backend RPC.
 * Handles both XP redemption codes and the hidden developer activation code server-side.
 */
export async function submitRedeemCode(rawCode: string): Promise<RedeemCodeResponse> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('redeem_code_or_activate_dev', {
    p_code: rawCode.trim(),
  });
  if (error) throw new Error(error.message);
  return data as RedeemCodeResponse;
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
}): Promise<{
  id: string;
  code: string;
  code_preview: string;
  xp_reward: number;
  max_uses: number | null;
  expires_at: string | null;
}> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { data, error } = await cloud.rpc('dev_create_redeem_code', {
    p_code: params.customCode?.trim() || null,
    p_xp_reward: Math.round(params.xpReward),
    p_max_uses: params.maxUses,
    p_expires_at: params.expiresAt,
  });
  if (error) throw new Error(error.message);
  return data as {
    id: string;
    code: string;
    code_preview: string;
    xp_reward: number;
    max_uses: number | null;
    expires_at: string | null;
  };
}

export async function devDeactivateRedeemCode(codeId: string): Promise<void> {
  if (!cloud) throw new Error('AUTH_REQUIRED');
  const { error } = await cloud.rpc('dev_deactivate_redeem_code', {
    p_code_id: codeId,
  });
  if (error) throw new Error(error.message);
}
