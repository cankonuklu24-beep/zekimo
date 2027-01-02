-- =============================================================================
-- Zekimo Migration: Separate Redeem Codes, Hidden Developer Mode, MAX XP Code,
-- Redeem Code Editing, and Persistent Dashboard Grid Layout.
--
-- Safe & idempotent: preserves all existing users, XP, codes, and workspaces.
-- Paste into Supabase -> SQL Editor -> New query -> Run.
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Extend user_progression non-destructively with persistent dashboard_layout
alter table public.user_progression
  add column if not exists dashboard_layout jsonb;

-- 2. Developer settings (e.g., whether MAX XP developer code is currently enabled)
create table if not exists public.developer_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.developer_settings enable row level security;
-- Unreadable/unwritable directly by clients; managed strictly via SECURITY DEFINER RPCs.

insert into public.developer_settings (key, value)
values ('max_xp_code_config', jsonb_build_object('enabled', true, 'max_xp', 10000))
on conflict (key) do nothing;

-- 3. Update get_my_progression_state to include dashboard_layout & max_xp config (for developers)
create or replace function public.get_my_progression_state()
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prog public.user_progression%rowtype;
  v_history json;
begin
  if v_uid is null then
    return json_build_object(
      'authenticated', false,
      'is_developer', false,
      'lifetime_xp', 0,
      'manual_reward_unlocks', '[]'::json,
      'dashboard_layout', null,
      'redemptions', '[]'::json
    );
  end if;

  insert into public.user_progression (user_id) values (v_uid) on conflict do nothing;
  select * into v_prog from public.user_progression where user_id = v_uid;

  select coalesce(
    json_agg(
      json_build_object(
        'id', r.id,
        'code_preview', r.code_preview,
        'xp_awarded', r.xp_awarded,
        'redeemed_at', r.redeemed_at
      ) order by r.redeemed_at desc
    ),
    '[]'::json
  )
  into v_history
  from (
    select id, code_preview, xp_awarded, redeemed_at
    from public.code_redemptions
    where user_id = v_uid
    order by redeemed_at desc
    limit 40
  ) r;

  return json_build_object(
    'authenticated', true,
    'is_developer', public.is_developer(),
    'lifetime_xp', v_prog.lifetime_xp,
    'manual_reward_unlocks', coalesce(to_json(v_prog.manual_reward_unlocks), '[]'::json),
    'dashboard_layout', v_prog.dashboard_layout,
    'redemptions', v_history
  );
end;
$$;
grant execute on function public.get_my_progression_state() to authenticated;

-- 4. Persist user's grid dashboard layout securely per authenticated user
create or replace function public.save_my_dashboard_layout(p_layout jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_layout is null or jsonb_typeof(p_layout) <> 'array' or jsonb_array_length(p_layout) > 24 then
    raise exception 'INVALID_LAYOUT';
  end if;

  insert into public.user_progression (user_id, dashboard_layout, updated_at)
  values (v_uid, p_layout, now())
  on conflict (user_id) do update
    set dashboard_layout = p_layout,
        updated_at = now();

  return p_layout;
end;
$$;
grant execute on function public.save_my_dashboard_layout(jsonb) to authenticated;

-- 5. Normal user Redeem Code RPC — strictly for shareable XP codes ONLY.
--    NEVER accepts developer activation codes or MAX XP developer codes.
create or replace function public.redeem_xp_code(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_normalized text;
  v_hash text;
  v_code public.redeem_codes%rowtype;
  v_new_xp bigint;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_normalized := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  if char_length(v_normalized) < 4 then
    raise exception 'INVALID_CODE';
  end if;

  v_hash := encode(digest(v_normalized, 'sha256'), 'hex');

  select * into v_code
  from public.redeem_codes
  where code_hash = v_hash
  for update;

  if not found or not v_code.active then
    raise exception 'INVALID_CODE';
  end if;

  if v_code.expires_at is not null and v_code.expires_at <= now() then
    raise exception 'CODE_EXPIRED';
  end if;

  if v_code.max_uses is not null and v_code.uses_count >= v_code.max_uses then
    raise exception 'CODE_LIMIT_REACHED';
  end if;

  if v_code.single_use_per_user and exists (
    select 1 from public.code_redemptions
    where code_id = v_code.id and user_id = v_uid
  ) then
    raise exception 'ALREADY_REDEEMED';
  end if;

  insert into public.code_redemptions (code_id, user_id, code_preview, xp_awarded)
  values (v_code.id, v_uid, v_code.code_preview, v_code.xp_reward);

  update public.redeem_codes
  set uses_count = uses_count + 1
  where id = v_code.id;

  insert into public.user_progression (user_id, lifetime_xp, updated_at)
  values (v_uid, v_code.xp_reward, now())
  on conflict (user_id) do update
    set lifetime_xp = public.user_progression.lifetime_xp + v_code.xp_reward,
        updated_at = now()
  returning lifetime_xp into v_new_xp;

  return json_build_object(
    'xp_awarded', v_code.xp_reward,
    'new_lifetime_xp', v_new_xp,
    'code_preview', v_code.code_preview
  );
end;
$$;
grant execute on function public.redeem_xp_code(text) to authenticated;

-- 6. Separate hidden Developer Activation RPC (completely decoupled from normal Redeem Code)
create or replace function public.activate_developer_access(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_normalized text;
  v_hash text;
  v_dev_hash text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_normalized := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  if char_length(v_normalized) < 6 then
    raise exception 'INVALID_DEV_CODE';
  end if;

  v_hash := encode(digest(v_normalized, 'sha256'), 'hex');

  select value_hash into v_dev_hash
  from public.developer_secrets
  where key = 'developer_activation_code';

  if v_dev_hash is null or v_dev_hash <> v_hash then
    insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
    values (v_uid, 'developer_activation_denied', v_uid, jsonb_build_object('reason', 'invalid_code'));
    raise exception 'INVALID_DEV_CODE';
  end if;

  insert into public.developer_activations (user_id, granted_at, revoked)
  values (v_uid, now(), false)
  on conflict (user_id) do update set granted_at = now(), revoked = false;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (v_uid, 'developer_activated', v_uid, jsonb_build_object('method', 'developer_code'));

  return json_build_object('is_developer', true);
end;
$$;
grant execute on function public.activate_developer_access(text) to authenticated;

-- 7. Special MAX XP Developer Code RPC — strictly restricted to authorized developers!
--    Normal users cannot invoke this even if they know a code.
create or replace function public.redeem_max_xp_developer_code(p_code text, p_all_reward_ids text[] default '{}')
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_normalized text;
  v_hash text;
  v_secret_hash text;
  v_cfg jsonb;
  v_enabled boolean := true;
  v_max_xp bigint := 10000;
  v_new_xp bigint;
  v_unlocks text[];
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if not public.is_developer() then
    raise exception 'FORBIDDEN';
  end if;

  select value into v_cfg from public.developer_settings where key = 'max_xp_code_config';
  if v_cfg is not null then
    v_enabled := coalesce((v_cfg->>'enabled')::boolean, true);
    v_max_xp := greatest(10000, coalesce((v_cfg->>'max_xp')::bigint, 10000));
  end if;

  if not v_enabled then
    raise exception 'MAX_XP_CODE_DISABLED';
  end if;

  v_normalized := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_hash := encode(digest(v_normalized, 'sha256'), 'hex');

  select value_hash into v_secret_hash
  from public.developer_secrets
  where key = 'max_xp_developer_code';

  if v_secret_hash is null or v_secret_hash <> v_hash then
    insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
    values (v_uid, 'max_xp_code_denied', v_uid, jsonb_build_object('reason', 'invalid_code'));
    raise exception 'INVALID_MAX_XP_CODE';
  end if;

  insert into public.user_progression (user_id, lifetime_xp, manual_reward_unlocks, updated_at)
  values (v_uid, v_max_xp, coalesce(p_all_reward_ids, '{}'), now())
  on conflict (user_id) do update
    set lifetime_xp = greatest(public.user_progression.lifetime_xp, v_max_xp),
        manual_reward_unlocks = (
          select coalesce(array_agg(distinct x), '{}')
          from unnest(coalesce(public.user_progression.manual_reward_unlocks, '{}') || coalesce(p_all_reward_ids, '{}')) as x
        ),
        updated_at = now()
  returning lifetime_xp, manual_reward_unlocks into v_new_xp, v_unlocks;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (
    v_uid,
    'redeem_max_xp_code',
    v_uid,
    jsonb_build_object('new_lifetime_xp', v_new_xp, 'unlocked_count', coalesce(array_length(v_unlocks, 1), 0))
  );

  return json_build_object(
    'lifetime_xp', v_new_xp,
    'manual_reward_unlocks', coalesce(to_json(v_unlocks), '[]'::json)
  );
end;
$$;
grant execute on function public.redeem_max_xp_developer_code(text, text[]) to authenticated;

-- 8. Developer RPC: manage MAX XP code status & rotate its secret hash
create or replace function public.dev_manage_max_xp_code(
  p_enabled boolean,
  p_max_xp bigint default 10000,
  p_new_code text default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_clean_max bigint := greatest(10000, coalesce(p_max_xp, 10000));
  v_normalized text;
  v_rotated boolean := false;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;

  insert into public.developer_settings (key, value, updated_at)
  values ('max_xp_code_config', jsonb_build_object('enabled', coalesce(p_enabled, true), 'max_xp', v_clean_max), now())
  on conflict (key) do update
    set value = jsonb_build_object('enabled', coalesce(p_enabled, true), 'max_xp', v_clean_max),
        updated_at = now();

  if p_new_code is not null and char_length(trim(p_new_code)) >= 6 then
    v_normalized := upper(regexp_replace(trim(p_new_code), '\s+', '', 'g'));
    insert into public.developer_secrets (key, value_hash, updated_at)
    values ('max_xp_developer_code', encode(digest(v_normalized, 'sha256'), 'hex'), now())
    on conflict (key) do update
      set value_hash = excluded.value_hash,
          updated_at = now();
    v_rotated := true;
  end if;

  insert into public.developer_audit_logs (actor_id, action, payload)
  values (
    auth.uid(),
    'manage_max_xp_code',
    jsonb_build_object('enabled', coalesce(p_enabled, true), 'max_xp', v_clean_max, 'rotated', v_rotated)
  );

  return json_build_object('enabled', coalesce(p_enabled, true), 'max_xp', v_clean_max, 'rotated', v_rotated);
end;
$$;
grant execute on function public.dev_manage_max_xp_code(boolean, bigint, text) to authenticated;

-- 9. Developer RPC: create & edit shareable campaign redeem codes (with single_use_per_user & active toggle)
create or replace function public.dev_create_redeem_code(
  p_code text default null,
  p_xp_reward int default 250,
  p_max_uses int default 1,
  p_expires_at timestamptz default null,
  p_single_use_per_user boolean default true
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_raw text;
  v_normalized text;
  v_hash text;
  v_preview text;
  v_id uuid;
  v_hex text;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;
  if p_xp_reward is null or p_xp_reward <= 0 or p_xp_reward > 500000 then
    raise exception 'INVALID_XP_REWARD';
  end if;

  if p_code is null or char_length(trim(p_code)) = 0 then
    v_hex := upper(encode(gen_random_bytes(6), 'hex'));
    v_raw := 'ZKM-' || substr(v_hex, 1, 4) || '-' || substr(v_hex, 5, 4) || '-' || substr(v_hex, 9, 4);
  else
    v_raw := upper(trim(p_code));
  end if;

  v_normalized := upper(regexp_replace(v_raw, '\s+', '', 'g'));
  v_hash := encode(digest(v_normalized, 'sha256'), 'hex');
  -- Show full campaign label if short (<=16 chars), otherwise mask middle
  if char_length(v_raw) <= 16 then
    v_preview := v_raw;
  else
    v_preview := left(v_raw, 4) || '••••' || right(v_raw, 4);
  end if;

  insert into public.redeem_codes (
    code_hash, code_preview, xp_reward, max_uses, single_use_per_user, expires_at, created_by
  )
  values (
    v_hash, v_preview, p_xp_reward, p_max_uses, coalesce(p_single_use_per_user, true), p_expires_at, auth.uid()
  )
  returning id into v_id;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (
    auth.uid(),
    'create_redeem_code',
    null,
    jsonb_build_object(
      'code_id', v_id,
      'code_preview', v_preview,
      'xp_reward', p_xp_reward,
      'max_uses', p_max_uses,
      'single_use_per_user', coalesce(p_single_use_per_user, true),
      'expires_at', p_expires_at
    )
  );

  return json_build_object(
    'id', v_id,
    'code', v_raw,
    'code_preview', v_preview,
    'xp_reward', p_xp_reward,
    'max_uses', p_max_uses,
    'single_use_per_user', coalesce(p_single_use_per_user, true),
    'expires_at', p_expires_at
  );
end;
$$;
grant execute on function public.dev_create_redeem_code(text, int, int, timestamptz, boolean) to authenticated;

create or replace function public.dev_update_redeem_code(
  p_code_id uuid,
  p_xp_reward int default null,
  p_max_uses int default null,
  p_clear_max_uses boolean default false,
  p_expires_at timestamptz default null,
  p_clear_expires_at boolean default false,
  p_active boolean default null
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_row public.redeem_codes%rowtype;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;

  update public.redeem_codes
  set
    xp_reward = coalesce(p_xp_reward, xp_reward),
    max_uses = case when p_clear_max_uses then null else coalesce(p_max_uses, max_uses) end,
    expires_at = case when p_clear_expires_at then null else coalesce(p_expires_at, expires_at) end,
    active = coalesce(p_active, active)
  where id = p_code_id
  returning * into v_row;

  if not found then raise exception 'INVALID_CODE'; end if;

  insert into public.developer_audit_logs (actor_id, action, payload)
  values (
    auth.uid(),
    'update_redeem_code',
    jsonb_build_object(
      'code_id', p_code_id,
      'code_preview', v_row.code_preview,
      'xp_reward', v_row.xp_reward,
      'max_uses', v_row.max_uses,
      'active', v_row.active
    )
  );

  return json_build_object(
    'id', v_row.id,
    'code_preview', v_row.code_preview,
    'xp_reward', v_row.xp_reward,
    'max_uses', v_row.max_uses,
    'uses_count', v_row.uses_count,
    'active', v_row.active,
    'expires_at', v_row.expires_at
  );
end;
$$;
grant execute on function public.dev_update_redeem_code(uuid, int, int, boolean, timestamptz, boolean, boolean) to authenticated;

-- 10. Update dev_dashboard_data to include single_use_per_user and max_xp_code_status
create or replace function public.dev_dashboard_data(p_target_user uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_target uuid := coalesce(p_target_user, auth.uid());
  v_prog public.user_progression%rowtype;
  v_max_cfg jsonb;
  v_has_max_secret boolean;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;

  insert into public.user_progression (user_id) values (v_target) on conflict do nothing;
  select * into v_prog from public.user_progression where user_id = v_target;
  select value into v_max_cfg from public.developer_settings where key = 'max_xp_code_config';
  select exists (select 1 from public.developer_secrets where key = 'max_xp_developer_code') into v_has_max_secret;

  return json_build_object(
    'inspected', json_build_object(
      'user_id', v_target,
      'lifetime_xp', v_prog.lifetime_xp,
      'manual_reward_unlocks', coalesce(to_json(v_prog.manual_reward_unlocks), '[]'::json),
      'updated_at', v_prog.updated_at
    ),
    'max_xp_code', json_build_object(
      'configured', v_has_max_secret,
      'enabled', coalesce((v_max_cfg->>'enabled')::boolean, true),
      'max_xp', coalesce((v_max_cfg->>'max_xp')::bigint, 10000)
    ),
    'codes', (
      select coalesce(json_agg(c order by c.created_at desc), '[]'::json)
      from (
        select id, code_preview, xp_reward, max_uses, uses_count, single_use_per_user, expires_at, active, created_at
        from public.redeem_codes
        order by created_at desc
        limit 60
      ) c
    ),
    'redemptions', (
      select coalesce(json_agg(r order by r.redeemed_at desc), '[]'::json)
      from (
        select id, user_id, code_preview, xp_awarded, redeemed_at
        from public.code_redemptions
        order by redeemed_at desc
        limit 60
      ) r
    ),
    'audit_logs', (
      select coalesce(json_agg(a order by a.created_at desc), '[]'::json)
      from (
        select id, actor_id, action, target_user_id, payload, created_at
        from public.developer_audit_logs
        order by created_at desc
        limit 60
      ) a
    )
  );
end;
$$;
grant execute on function public.dev_dashboard_data(uuid) to authenticated;

-- Remove old combined RPC so normal Redeem Code and Developer Code remain strictly separated
drop function if exists public.redeem_code_or_activate_dev(text);
