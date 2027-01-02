-- =============================================================================
-- Zekimo database setup (Supabase / Postgres)
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to run again; it only creates what's missing.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Profiles: one row per account, created automatically on sign-up.
-- role decides who can moderate: 'member' (default), 'moderator', 'admin'.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable" on public.profiles for select using (true);
-- No update policy: roles can only be changed from the Supabase dashboard.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role in ('moderator', 'admin')
  );
$$;

-- ---------------------------------------------------------------------------
-- Progress sync: each user's whole local workspace as one JSON document.
-- ---------------------------------------------------------------------------
create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_workspaces enable row level security;

drop policy if exists "own workspace" on public.user_workspaces;
create policy "own workspace" on public.user_workspaces
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Community decks. New/edited decks are 'pending' until a moderator publishes
-- them. Decks with 3+ reports are hidden automatically until a moderator looks.
-- ---------------------------------------------------------------------------
create table if not exists public.community_decks (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  owner_name text not null default '' check (char_length(owner_name) <= 60),
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 180),
  direction text not null check (char_length(direction) <= 12),
  level text not null check (char_length(level) <= 20),
  cover_url text,
  cards jsonb not null check (jsonb_typeof(cards) = 'array' and jsonb_array_length(cards) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected', 'hidden')),
  report_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_decks_status_idx on public.community_decks (status, created_at desc);
alter table public.community_decks enable row level security;

drop policy if exists "read published, own, or as moderator" on public.community_decks;
create policy "read published, own, or as moderator" on public.community_decks
  for select using (status = 'published' or owner_id = auth.uid() or public.is_moderator());

drop policy if exists "owners submit for review" on public.community_decks;
create policy "owners submit for review" on public.community_decks
  for insert with check (owner_id = auth.uid() and status = 'pending' and report_count = 0);

drop policy if exists "owners edit (goes back to review)" on public.community_decks;
create policy "owners edit (goes back to review)" on public.community_decks
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid() and status = 'pending');

drop policy if exists "moderators manage" on public.community_decks;
create policy "moderators manage" on public.community_decks
  for update using (public.is_moderator());

drop policy if exists "owners or moderators delete" on public.community_decks;
create policy "owners or moderators delete" on public.community_decks
  for delete using (owner_id = auth.uid() or public.is_moderator());

-- Regular users can't reset their own report count; keep updated_at fresh.
create or replace function public.protect_community_deck()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_moderator() then
    new.report_count := old.report_count;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists community_decks_protect on public.community_decks;
create trigger community_decks_protect
  before update on public.community_decks
  for each row execute function public.protect_community_deck();

-- ---------------------------------------------------------------------------
-- Reports: one per person per deck. Only moderators can read them.
-- ---------------------------------------------------------------------------
create table if not exists public.deck_reports (
  id bigint generated always as identity primary key,
  deck_id text not null references public.community_decks on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (deck_id, reporter_id)
);
alter table public.deck_reports enable row level security;

drop policy if exists "signed-in users report" on public.deck_reports;
create policy "signed-in users report" on public.deck_reports
  for insert with check (reporter_id = auth.uid());

drop policy if exists "moderators read reports" on public.deck_reports;
create policy "moderators read reports" on public.deck_reports
  for select using (public.is_moderator());

create or replace function public.count_deck_report()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.community_decks
     set report_count = report_count + 1,
         status = case when report_count + 1 >= 3 and status = 'published' then 'hidden' else status end
   where id = new.deck_id;
  return new;
end;
$$;

drop trigger if exists deck_reports_count on public.deck_reports;
create trigger deck_reports_count
  after insert on public.deck_reports
  for each row execute function public.count_deck_report();

-- ---------------------------------------------------------------------------
-- Storage for deck cover images: public to read, each user writes only to
-- their own folder, JPEG only, max 1 MB (the app shrinks images before upload).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('deck-covers', 'deck-covers', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "covers are public" on storage.objects;
create policy "covers are public" on storage.objects
  for select using (bucket_id = 'deck-covers');

drop policy if exists "upload own covers" on storage.objects;
create policy "upload own covers" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'deck-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "replace own covers" on storage.objects;
create policy "replace own covers" on storage.objects
  for update to authenticated
  using (bucket_id = 'deck-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "delete own covers" on storage.objects;
create policy "delete own covers" on storage.objects
  for delete to authenticated
  using (bucket_id = 'deck-covers' and (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================================
-- Part 2 (Dec 2026): ratings, add counts, card pictures, feedback, usage stats,
-- AI deck maker limits, premium plans and account deletion.
-- Also safe to run again.
-- =============================================================================

-- Plans: 'free' or 'premium'. Only the server (payments, dashboard) changes this.
alter table public.profiles add column if not exists plan text not null default 'free';
alter table public.profiles drop constraint if exists profiles_plan_check;
alter table public.profiles add constraint profiles_plan_check check (plan in ('free', 'premium'));
alter table public.profiles add column if not exists premium_until timestamptz;
alter table public.profiles add column if not exists display_name text check (char_length(display_name) <= 60);

-- Community deck numbers shown in the app
alter table public.community_decks add column if not exists rating_avg numeric(3, 2) not null default 0;
alter table public.community_decks add column if not exists rating_count int not null default 0;
alter table public.community_decks add column if not exists add_count int not null default 0;
alter table public.community_decks add column if not exists source text not null default 'original';
alter table public.community_decks drop constraint if exists community_decks_source_check;
alter table public.community_decks add constraint community_decks_source_check check (source in ('original', 'ai', 'anki'));
alter table public.community_decks add column if not exists rights_confirmed boolean not null default false;
create index if not exists community_decks_rating_idx on public.community_decks (status, rating_avg desc, rating_count desc);
create index if not exists community_decks_adds_idx on public.community_decks (status, add_count desc);

-- Owners can't change their own numbers either
create or replace function public.protect_community_deck()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_moderator() then
    new.report_count := old.report_count;
    new.rating_avg := old.rating_avg;
    new.rating_count := old.rating_count;
    new.add_count := old.add_count;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Star ratings (1–5) with an optional short review. One per person per deck;
-- rating again replaces the old one. You can't rate your own deck.
-- ---------------------------------------------------------------------------
create table if not exists public.deck_ratings (
  deck_id text not null references public.community_decks on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  stars int not null check (stars between 1 and 5),
  review text not null default '' check (char_length(review) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (deck_id, user_id)
);
alter table public.deck_ratings enable row level security;

drop policy if exists "ratings are readable" on public.deck_ratings;
create policy "ratings are readable" on public.deck_ratings for select using (true);

drop policy if exists "rate others' decks" on public.deck_ratings;
create policy "rate others' decks" on public.deck_ratings
  for insert with check (
    user_id = auth.uid()
    and not exists (select 1 from public.community_decks d where d.id = deck_id and d.owner_id = auth.uid())
  );

drop policy if exists "change own rating" on public.deck_ratings;
create policy "change own rating" on public.deck_ratings
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "remove own rating or moderate" on public.deck_ratings;
create policy "remove own rating or moderate" on public.deck_ratings
  for delete using (user_id = auth.uid() or public.is_moderator());

create or replace function public.refresh_deck_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target text := coalesce(new.deck_id, old.deck_id);
begin
  update public.community_decks d
     set rating_avg = coalesce((select round(avg(stars)::numeric, 2) from public.deck_ratings where deck_id = target), 0),
         rating_count = (select count(*) from public.deck_ratings where deck_id = target)
   where d.id = target;
  return null;
end;
$$;

drop trigger if exists deck_ratings_refresh on public.deck_ratings;
create trigger deck_ratings_refresh
  after insert or update or delete on public.deck_ratings
  for each row execute function public.refresh_deck_rating();

-- ---------------------------------------------------------------------------
-- "Added" counter: anyone (guests too) can bump it when they add a deck.
-- ---------------------------------------------------------------------------
create or replace function public.count_deck_add(p_deck_id text)
returns void language sql security definer set search_path = public as $$
  update public.community_decks set add_count = add_count + 1 where id = p_deck_id and status = 'published';
$$;
grant execute on function public.count_deck_add(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Card pictures of published decks: public to read, each user writes only to
-- their own folder, small images only (the app shrinks them first).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-images', 'card-images', true, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "card images are public" on storage.objects;
create policy "card images are public" on storage.objects
  for select using (bucket_id = 'card-images');

drop policy if exists "upload own card images" on storage.objects;
create policy "upload own card images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'card-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "replace own card images" on storage.objects;
create policy "replace own card images" on storage.objects
  for update to authenticated
  using (bucket_id = 'card-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "delete own card images" on storage.objects;
create policy "delete own card images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'card-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Feedback from the app. Anyone can send; only moderators read.
-- ---------------------------------------------------------------------------
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete set null default auth.uid(),
  device_id text not null default '' check (char_length(device_id) <= 64),
  kind text not null default 'idea' check (kind in ('idea', 'bug', 'content', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  page text not null default '' check (char_length(page) <= 60),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;

drop policy if exists "anyone sends feedback" on public.feedback;
create policy "anyone sends feedback" on public.feedback
  for insert with check (user_id is null or user_id = auth.uid());

drop policy if exists "moderators read feedback" on public.feedback;
create policy "moderators read feedback" on public.feedback
  for select using (public.is_moderator());

drop policy if exists "moderators close feedback" on public.feedback;
create policy "moderators close feedback" on public.feedback
  for update using (public.is_moderator());

-- ---------------------------------------------------------------------------
-- Days the app was opened, per device (a random id, no personal data).
-- This is how we see whether people come back. Only moderators read it.
-- ---------------------------------------------------------------------------
create table if not exists public.activity_days (
  device_id text not null check (char_length(device_id) between 8 and 64),
  day date not null,
  user_id uuid references auth.users on delete set null default auth.uid(),
  primary key (device_id, day)
);
alter table public.activity_days enable row level security;

drop policy if exists "devices log their day" on public.activity_days;
create policy "devices log their day" on public.activity_days
  for insert with check ((user_id is null or user_id = auth.uid()) and day between current_date - 1 and current_date + 1);

drop policy if exists "moderators read activity" on public.activity_days;
create policy "moderators read activity" on public.activity_days
  for select using (public.is_moderator());

-- Numbers for the Moderation tab: active devices and how many came back.
create or replace function public.usage_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  result json;
begin
  if not public.is_moderator() then
    raise exception 'Moderators only';
  end if;
  with firsts as (
    select device_id, min(day) as first_day from public.activity_days group by device_id
  )
  select json_build_object(
    'today', (select count(*) from public.activity_days where day = current_date),
    'last7', (select count(distinct device_id) from public.activity_days where day > current_date - 7),
    'last30', (select count(distinct device_id) from public.activity_days where day > current_date - 30),
    'new7', (select count(*) from firsts where first_day > current_date - 7),
    'accounts', (select count(*) from public.profiles),
    'premium', (select count(*) from public.profiles where plan = 'premium'),
    -- Of devices first seen 8–14 days ago, the share that came back 7+ days after their first day
    'week1_return', (
      select case when count(*) = 0 then null else round(100.0 * count(*) filter (where back) / count(*)) end
      from (
        select f.device_id,
               exists (select 1 from public.activity_days a where a.device_id = f.device_id and a.day >= f.first_day + 7) as back
        from firsts f
        where f.first_day between current_date - 14 and current_date - 8
      ) c
    ),
    'daily', (
      select coalesce(json_agg(json_build_object('day', d, 'devices', n) order by d), '[]'::json)
      from (
        select day as d, count(*) as n from public.activity_days
        where day > current_date - 30 group by day
      ) x
    ),
    'pending_decks', (select count(*) from public.community_decks where status = 'pending'),
    'hidden_decks', (select count(*) from public.community_decks where status = 'hidden'),
    'open_feedback', (select count(*) from public.feedback where not done)
  ) into result;
  return result;
end;
$$;
grant execute on function public.usage_stats() to authenticated;

-- ---------------------------------------------------------------------------
-- AI deck maker: one row per deck made. The make-deck function writes these
-- with the service key; people can only read their own (to see what's left).
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  kind text not null default 'deck',
  cards int not null default 0,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_month_idx on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;

drop policy if exists "read own ai usage" on public.ai_usage;
create policy "read own ai usage" on public.ai_usage
  for select using (user_id = auth.uid() or public.is_moderator());

-- Monthly AI limits. Change the numbers here any time.
create or replace function public.ai_quota()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'plan', coalesce(p.plan, 'free'),
    'used', (select count(*) from public.ai_usage u
             where u.user_id = auth.uid() and u.created_at >= date_trunc('month', now())),
    'limit', case when coalesce(p.plan, 'free') = 'premium'
                       and (p.premium_until is null or p.premium_until > now()) then 50 else 3 end
  )
  from (select auth.uid() as id) me
  left join public.profiles p on p.id = me.id;
$$;
grant execute on function public.ai_quota() to authenticated;

-- ---------------------------------------------------------------------------
-- Delete my account (App Store and Play Store require this). Removes the login;
-- everything tied to it (profile, synced progress, decks, ratings) goes with it.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  -- (The app removes the person's uploaded pictures through the Storage API first.)
  delete from auth.users where id = auth.uid();
end;
$$;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Reward Road Progression, Redeem Codes & Server-Authorized Developer Mode
-- All sensitive validation, XP grants, and developer checks happen server-side.
-- Ordinary users can NEVER directly mutate XP or redeem codes via client APIs.
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto;

create table if not exists public.user_progression (
  user_id uuid primary key references auth.users on delete cascade,
  lifetime_xp bigint not null default 0 check (lifetime_xp >= 0),
  manual_reward_unlocks text[] not null default '{}',
  selected_avatar text,
  selected_wallpaper text,
  dnd_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.user_progression enable row level security;

drop policy if exists "read own progression or developer" on public.user_progression;
create policy "read own progression or developer" on public.user_progression
  for select using (user_id = auth.uid() or public.is_moderator());
-- Intentionally NO client insert/update/delete policies: all XP/reward changes go through SECURITY DEFINER RPCs.

-- Hashed secrets table (completely unreadable by anon/authenticated; only SECURITY DEFINER / service_role)
create table if not exists public.developer_secrets (
  key text primary key,
  value_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.developer_secrets enable row level security;
-- To set or rotate the hidden Developer Activation Code from Supabase SQL Editor:
--   insert into public.developer_secrets (key, value_hash)
--   values ('developer_activation_code', encode(digest(upper('YOUR-PRIVATE-DEV-CODE'), 'sha256'), 'hex'))
--   on conflict (key) do update set value_hash = excluded.value_hash, updated_at = now();

create table if not exists public.developer_activations (
  user_id uuid primary key references auth.users on delete cascade,
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked boolean not null default false
);
alter table public.developer_activations enable row level security;

drop policy if exists "read own developer status" on public.developer_activations;
create policy "read own developer status" on public.developer_activations
  for select using (user_id = auth.uid());

create or replace function public.is_developer()
returns boolean language sql stable security definer set search_path = public as $$
  select
    exists (
      select 1 from public.profiles where id = auth.uid() and role = 'admin'
    )
    or exists (
      select 1 from public.developer_activations
      where user_id = auth.uid()
        and revoked = false
        and (expires_at is null or expires_at > now())
    );
$$;

create table if not exists public.redeem_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text unique not null,
  code_preview text not null,
  xp_reward int not null check (xp_reward > 0 and xp_reward <= 500000),
  max_uses int check (max_uses is null or max_uses > 0),
  uses_count int not null default 0 check (uses_count >= 0),
  single_use_per_user boolean not null default true,
  expires_at timestamptz,
  active boolean not null default true,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists redeem_codes_active_idx on public.redeem_codes (active, created_at desc);
alter table public.redeem_codes enable row level security;

drop policy if exists "developers read redeem codes" on public.redeem_codes;
create policy "developers read redeem codes" on public.redeem_codes
  for select using (public.is_developer());

create table if not exists public.code_redemptions (
  id bigint generated always as identity primary key,
  code_id uuid not null references public.redeem_codes on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  code_preview text not null default '',
  xp_awarded int not null check (xp_awarded > 0),
  redeemed_at timestamptz not null default now()
);
create unique index if not exists code_redemptions_user_unique_idx on public.code_redemptions (code_id, user_id);
create index if not exists code_redemptions_user_idx on public.code_redemptions (user_id, redeemed_at desc);
alter table public.code_redemptions enable row level security;

drop policy if exists "read own redemptions or developer" on public.code_redemptions;
create policy "read own redemptions or developer" on public.code_redemptions
  for select using (user_id = auth.uid() or public.is_developer());

create table if not exists public.developer_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users on delete cascade,
  action text not null,
  target_user_id uuid references auth.users on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists developer_audit_logs_created_idx on public.developer_audit_logs (created_at desc);
alter table public.developer_audit_logs enable row level security;

drop policy if exists "developers read audit logs" on public.developer_audit_logs;
create policy "developers read audit logs" on public.developer_audit_logs
  for select using (public.is_developer());

-- Server-verified progression state & own redemption history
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
    limit 30
  ) r;

  return json_build_object(
    'authenticated', true,
    'is_developer', public.is_developer(),
    'lifetime_xp', v_prog.lifetime_xp,
    'manual_reward_unlocks', coalesce(to_json(v_prog.manual_reward_unlocks), '[]'::json),
    'redemptions', v_history
  );
end;
$$;
grant execute on function public.get_my_progression_state() to authenticated;

-- Unified secure entry point: validates either the hidden developer activation code OR an XP redeem code
create or replace function public.redeem_code_or_activate_dev(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_normalized text;
  v_hash text;
  v_dev_hash text;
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

  -- 1. Check hidden developer activation secret first
  select value_hash into v_dev_hash
  from public.developer_secrets
  where key = 'developer_activation_code';

  if v_dev_hash is not null and v_dev_hash = v_hash then
    insert into public.developer_activations (user_id, granted_at, revoked)
    values (v_uid, now(), false)
    on conflict (user_id) do update set granted_at = now(), revoked = false;

    insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
    values (v_uid, 'developer_activated', v_uid, jsonb_build_object('method', 'activation_code'));

    return json_build_object('kind', 'developer_activated', 'is_developer', true);
  end if;

  -- 2. Validate XP redeem code atomically with row lock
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

  if exists (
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
    'kind', 'xp_awarded',
    'xp_awarded', v_code.xp_reward,
    'new_lifetime_xp', v_new_xp,
    'code_preview', v_code.code_preview
  );
end;
$$;
grant execute on function public.redeem_code_or_activate_dev(text) to authenticated;

-- Developer-only RPC: grant XP
create or replace function public.dev_grant_xp(p_target_user uuid, p_amount int, p_reason text default '')
returns json language plpgsql security definer set search_path = public as $$
declare
  v_new_xp bigint;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;
  if p_target_user is null or p_amount is null or p_amount <= 0 or p_amount > 500000 then
    raise exception 'INVALID_AMOUNT';
  end if;

  insert into public.user_progression (user_id, lifetime_xp, updated_at)
  values (p_target_user, p_amount, now())
  on conflict (user_id) do update
    set lifetime_xp = public.user_progression.lifetime_xp + p_amount,
        updated_at = now()
  returning lifetime_xp into v_new_xp;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (auth.uid(), 'grant_xp', p_target_user, jsonb_build_object('amount', p_amount, 'new_xp', v_new_xp, 'reason', left(coalesce(p_reason, ''), 200)));

  return json_build_object('user_id', p_target_user, 'lifetime_xp', v_new_xp);
end;
$$;
grant execute on function public.dev_grant_xp(uuid, int, text) to authenticated;

-- Developer-only RPC: remove XP (requires explicit p_confirmed = true)
create or replace function public.dev_remove_xp(p_target_user uuid, p_amount int, p_reason text default '', p_confirmed boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_new_xp bigint;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;
  if not coalesce(p_confirmed, false) then raise exception 'CONFIRMATION_REQUIRED'; end if;
  if p_target_user is null or p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;

  insert into public.user_progression (user_id, lifetime_xp, updated_at)
  values (p_target_user, 0, now())
  on conflict (user_id) do update
    set lifetime_xp = greatest(0, public.user_progression.lifetime_xp - p_amount),
        updated_at = now()
  returning lifetime_xp into v_new_xp;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (auth.uid(), 'remove_xp', p_target_user, jsonb_build_object('amount', p_amount, 'new_xp', v_new_xp, 'reason', left(coalesce(p_reason, ''), 200)));

  return json_build_object('user_id', p_target_user, 'lifetime_xp', v_new_xp);
end;
$$;
grant execute on function public.dev_remove_xp(uuid, int, text, boolean) to authenticated;

-- Developer-only RPC: unlock a specific Reward Road milestone for an account
create or replace function public.dev_unlock_reward(p_target_user uuid, p_reward_id text, p_reason text default '')
returns json language plpgsql security definer set search_path = public as $$
declare
  v_unlocks text[];
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;
  if p_target_user is null or char_length(trim(coalesce(p_reward_id, ''))) = 0 then
    raise exception 'INVALID_REWARD_ID';
  end if;

  insert into public.user_progression (user_id, manual_reward_unlocks, updated_at)
  values (p_target_user, array[trim(p_reward_id)], now())
  on conflict (user_id) do update
    set manual_reward_unlocks = case
          when trim(p_reward_id) = any(public.user_progression.manual_reward_unlocks) then public.user_progression.manual_reward_unlocks
          else array_append(public.user_progression.manual_reward_unlocks, trim(p_reward_id))
        end,
        updated_at = now()
  returning manual_reward_unlocks into v_unlocks;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (auth.uid(), 'unlock_reward', p_target_user, jsonb_build_object('reward_id', trim(p_reward_id), 'reason', left(coalesce(p_reason, ''), 200)));

  return json_build_object('user_id', p_target_user, 'manual_reward_unlocks', coalesce(to_json(v_unlocks), '[]'::json));
end;
$$;
grant execute on function public.dev_unlock_reward(uuid, text, text) to authenticated;

-- Developer-only RPC: generate / create a new XP redeem code (unguessable random default if blank)
create or replace function public.dev_create_redeem_code(
  p_code text default null,
  p_xp_reward int default 250,
  p_max_uses int default 1,
  p_expires_at timestamptz default null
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
  v_preview := left(v_raw, 4) || '••••' || right(v_raw, 4);

  insert into public.redeem_codes (code_hash, code_preview, xp_reward, max_uses, expires_at, created_by)
  values (v_hash, v_preview, p_xp_reward, p_max_uses, p_expires_at, auth.uid())
  returning id into v_id;

  insert into public.developer_audit_logs (actor_id, action, target_user_id, payload)
  values (
    auth.uid(),
    'create_redeem_code',
    null,
    jsonb_build_object('code_id', v_id, 'code_preview', v_preview, 'xp_reward', p_xp_reward, 'max_uses', p_max_uses, 'expires_at', p_expires_at)
  );

  return json_build_object(
    'id', v_id,
    'code', v_raw,
    'code_preview', v_preview,
    'xp_reward', p_xp_reward,
    'max_uses', p_max_uses,
    'expires_at', p_expires_at
  );
end;
$$;
grant execute on function public.dev_create_redeem_code(text, int, int, timestamptz) to authenticated;

create or replace function public.dev_deactivate_redeem_code(p_code_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;
  update public.redeem_codes set active = false where id = p_code_id;
  insert into public.developer_audit_logs (actor_id, action, payload)
  values (auth.uid(), 'deactivate_redeem_code', jsonb_build_object('code_id', p_code_id));
end;
$$;
grant execute on function public.dev_deactivate_redeem_code(uuid) to authenticated;

-- Developer-only RPC: inspect an account + list redeem codes, redemption history, and audit log
create or replace function public.dev_dashboard_data(p_target_user uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_target uuid := coalesce(p_target_user, auth.uid());
  v_prog public.user_progression%rowtype;
begin
  if not public.is_developer() then raise exception 'FORBIDDEN'; end if;

  insert into public.user_progression (user_id) values (v_target) on conflict do nothing;
  select * into v_prog from public.user_progression where user_id = v_target;

  return json_build_object(
    'inspected', json_build_object(
      'user_id', v_target,
      'lifetime_xp', v_prog.lifetime_xp,
      'manual_reward_unlocks', coalesce(to_json(v_prog.manual_reward_unlocks), '[]'::json),
      'updated_at', v_prog.updated_at
    ),
    'codes', (
      select coalesce(json_agg(c order by c.created_at desc), '[]'::json)
      from (
        select id, code_preview, xp_reward, max_uses, uses_count, expires_at, active, created_at
        from public.redeem_codes
        order by created_at desc
        limit 50
      ) c
    ),
    'redemptions', (
      select coalesce(json_agg(r order by r.redeemed_at desc), '[]'::json)
      from (
        select id, user_id, code_preview, xp_awarded, redeemed_at
        from public.code_redemptions
        order by redeemed_at desc
        limit 50
      ) r
    ),
    'audit_logs', (
      select coalesce(json_agg(a order by a.created_at desc), '[]'::json)
      from (
        select id, actor_id, action, target_user_id, payload, created_at
        from public.developer_audit_logs
        order by created_at desc
        limit 50
      ) a
    )
  );
end;
$$;
grant execute on function public.dev_dashboard_data(uuid) to authenticated;

-- Separate normal XP codes, hidden Developer activation, MAX XP Developer code,
-- redeem code editing, and persistent dashboard_layout (see migrations/20270102_redeem_dev_maxxp_dashboard_grid.sql)
alter table public.user_progression
  add column if not exists dashboard_layout jsonb;

create table if not exists public.developer_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.developer_settings enable row level security;

insert into public.developer_settings (key, value)
values ('max_xp_code_config', jsonb_build_object('enabled', true, 'max_xp', 10000))
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Data API access. New Supabase projects can start with no table access for
-- the API. Row Level Security (above, on every table) still decides which rows
-- each person can see or change; these lines only let the API reach the tables.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
