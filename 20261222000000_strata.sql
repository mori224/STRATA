-- Strata academy schema. Apply once to a new Supabase project.
-- All learner-owned tables enable RLS. Currency changes happen in private-schema triggers,
-- not in client-callable SECURITY DEFINER RPC endpoints.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  selected_language text not null default 'javascript'
    check (selected_language in ('python', 'javascript', 'rust', 'sql')),
  streak_days integer not null default 0 check (streak_days >= 0),
  last_active_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null default 0 check (balance between 0 and 5000),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  level_id integer not null check (level_id between 1 and 150),
  score smallint not null default 80 check (score between 0 and 100),
  coins_earned smallint not null default 0 check (coins_earned between 0 and 10),
  completed_at timestamptz not null default now(),
  primary key (user_id, level_id)
);

create table if not exists public.beginner_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_id integer not null check (lesson_id between 1 and 12),
  coins_earned smallint not null default 0 check (coins_earned between 0 and 4),
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists public.user_inventory (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id text not null check (item_id in (
    'concept-lens', 'trace-cards', 'recall-deck',
    'quiet-workspace', 'field-notes', 'chapter-atlas'
  )),
  price_paid integer not null default 0 check (price_paid between 0 and 5000),
  purchased_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.coin_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_key text not null,
  event_type text not null check (event_type in ('level', 'beginner', 'shop')),
  delta integer not null check (delta between -5000 and 10),
  created_at timestamptz not null default now(),
  unique (user_id, event_key)
);

create table if not exists public.learning_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists user_progress_user_completed_idx
  on public.user_progress (user_id, completed_at desc);
create index if not exists beginner_progress_user_completed_idx
  on public.beginner_progress (user_id, completed_at desc);
create index if not exists coin_events_user_created_idx
  on public.coin_events (user_id, created_at desc);
create index if not exists learning_notes_user_created_idx
  on public.learning_notes (user_id, created_at desc);

-- User bootstrap runs only from the auth.users trigger.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40)
  )
  on conflict (id) do nothing;

  insert into public.wallets (user_id, balance)
  values (new.id, 0)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_strata on auth.users;
create trigger on_auth_user_created_strata
after insert on auth.users
for each row execute function private.handle_new_auth_user();

-- Each new academy level is sequential and awards a fixed, capped amount.
-- This is a private trigger function, not an exposed PostgREST RPC function.
create or replace function private.before_user_progress_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_next_level integer;
  v_balance integer;
  v_award integer := 10;
  v_today date := (now() at time zone 'utc')::date;
begin
  if v_user_id is null or new.user_id is distinct from v_user_id then
    raise exception 'A valid signed-in learner is required.' using errcode = '42501';
  end if;

  select coalesce(max(level_id), 0) + 1
    into v_next_level
    from public.user_progress
    where user_id = v_user_id;

  if new.level_id <> v_next_level then
    raise exception 'Complete levels in order. The next available level is %.', v_next_level
      using errcode = '23514';
  end if;

  new.score := greatest(0, least(100, coalesce(new.score, 80)));
  new.coins_earned := 0;

  insert into public.wallets (user_id, balance)
  values (v_user_id, 0)
  on conflict (user_id) do nothing;

  select balance into v_balance
    from public.wallets
    where user_id = v_user_id
    for update;

  new.coins_earned := greatest(0, least(v_award, 5000 - v_balance));

  update public.wallets
    set balance = balance + new.coins_earned,
        updated_at = now()
    where user_id = v_user_id;

  insert into public.coin_events (user_id, event_key, event_type, delta)
  values (v_user_id, 'level:' || new.level_id::text, 'level', new.coins_earned);

  update public.profiles
    set streak_days = case
          when last_active_on = v_today then streak_days
          when last_active_on = v_today - 1 then streak_days + 1
          else 1
        end,
        last_active_on = v_today,
        updated_at = now()
    where id = v_user_id;

  return new;
end;
$$;

revoke all on function private.before_user_progress_insert() from public, anon, authenticated;
drop trigger if exists before_user_progress_insert_strata on public.user_progress;
create trigger before_user_progress_insert_strata
before insert on public.user_progress
for each row execute function private.before_user_progress_insert();

create or replace function private.before_beginner_progress_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_next_lesson integer;
  v_balance integer;
  v_award integer := 4;
  v_today date := (now() at time zone 'utc')::date;
begin
  if v_user_id is null or new.user_id is distinct from v_user_id then
    raise exception 'A valid signed-in learner is required.' using errcode = '42501';
  end if;

  select coalesce(max(lesson_id), 0) + 1
    into v_next_lesson
    from public.beginner_progress
    where user_id = v_user_id;

  if new.lesson_id <> v_next_lesson then
    raise exception 'Complete starter lessons in order. The next available lesson is %.', v_next_lesson
      using errcode = '23514';
  end if;

  new.coins_earned := 0;
  insert into public.wallets (user_id, balance)
  values (v_user_id, 0)
  on conflict (user_id) do nothing;

  select balance into v_balance
    from public.wallets
    where user_id = v_user_id
    for update;

  new.coins_earned := greatest(0, least(v_award, 5000 - v_balance));
  update public.wallets
    set balance = balance + new.coins_earned,
        updated_at = now()
    where user_id = v_user_id;

  insert into public.coin_events (user_id, event_key, event_type, delta)
  values (v_user_id, 'beginner:' || new.lesson_id::text, 'beginner', new.coins_earned);

  update public.profiles
    set streak_days = case
          when last_active_on = v_today then streak_days
          when last_active_on = v_today - 1 then streak_days + 1
          else 1
        end,
        last_active_on = v_today,
        updated_at = now()
    where id = v_user_id;

  return new;
end;
$$;

revoke all on function private.before_beginner_progress_insert() from public, anon, authenticated;
drop trigger if exists before_beginner_progress_insert_strata on public.beginner_progress;
create trigger before_beginner_progress_insert_strata
before insert on public.beginner_progress
for each row execute function private.before_beginner_progress_insert();

-- Inventory inserts are the only way to spend coins. Prices are fixed server-side.
create or replace function private.before_user_inventory_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_price integer;
  v_balance integer;
begin
  if v_user_id is null or new.user_id is distinct from v_user_id then
    raise exception 'A valid signed-in learner is required.' using errcode = '42501';
  end if;

  v_price := case new.item_id
    when 'concept-lens' then 90
    when 'trace-cards' then 120
    when 'recall-deck' then 145
    when 'quiet-workspace' then 160
    when 'field-notes' then 180
    when 'chapter-atlas' then 210
    else null
  end;

  if v_price is null then
    raise exception 'This learning tool is not available.' using errcode = '23514';
  end if;

  insert into public.wallets (user_id, balance)
  values (v_user_id, 0)
  on conflict (user_id) do nothing;

  select balance into v_balance
    from public.wallets
    where user_id = v_user_id
    for update;

  if v_balance < v_price then
    raise exception 'Not enough Strata Coins.' using errcode = '23514';
  end if;

  update public.wallets
    set balance = balance - v_price,
        updated_at = now()
    where user_id = v_user_id;

  new.price_paid := v_price;
  insert into public.coin_events (user_id, event_key, event_type, delta)
  values (v_user_id, 'shop:' || new.item_id, 'shop', -v_price);

  return new;
end;
$$;

revoke all on function private.before_user_inventory_insert() from public, anon, authenticated;
drop trigger if exists before_user_inventory_insert_strata on public.user_inventory;
create trigger before_user_inventory_insert_strata
before insert on public.user_inventory
for each row execute function private.before_user_inventory_insert();

-- Update timestamps only for the public profile fields the learner can edit.
create or replace function private.touch_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.touch_profile_updated_at() from public, anon, authenticated;
drop trigger if exists touch_profile_updated_at_strata on public.profiles;
create trigger touch_profile_updated_at_strata
before update on public.profiles
for each row execute function private.touch_profile_updated_at();

-- RLS is enabled on every exposed learner table.
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.user_progress enable row level security;
alter table public.beginner_progress enable row level security;
alter table public.user_inventory enable row level security;
alter table public.coin_events enable row level security;
alter table public.learning_notes enable row level security;

revoke all on table public.profiles, public.wallets, public.user_progress,
  public.beginner_progress, public.user_inventory, public.coin_events,
  public.learning_notes from anon, authenticated;

grant select on table public.profiles, public.wallets, public.user_progress,
  public.beginner_progress, public.user_inventory, public.coin_events to authenticated;
grant update (display_name, selected_language) on table public.profiles to authenticated;
grant insert on table public.user_progress, public.beginner_progress, public.user_inventory to authenticated;
grant select, insert, update, delete on table public.learning_notes to authenticated;

create policy "Learners read their profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Learners update their profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Learners read their wallet"
on public.wallets for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners read their academy progress"
on public.user_progress for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners add their own next academy level"
on public.user_progress for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Learners read their starter progress"
on public.beginner_progress for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners add their own next starter lesson"
on public.beginner_progress for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Learners read their own tools"
on public.user_inventory for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners purchase tools for themselves"
on public.user_inventory for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Learners read their own coin events"
on public.coin_events for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners read their own notes"
on public.learning_notes for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners create their own notes"
on public.learning_notes for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Learners update their own notes"
on public.learning_notes for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Learners delete their own notes"
on public.learning_notes for delete to authenticated
using ((select auth.uid()) = user_id);

comment on table public.profiles is 'Private learner profile and selected programming track.';
comment on table public.user_progress is 'Sequentially completed levels in the 150-level Strata academy.';
comment on table public.beginner_progress is 'Sequentially completed lessons in the beginner track.';
comment on table public.wallets is 'Strata Coins balance, capped at 5,000; changed only by private trigger functions.';
comment on table public.user_inventory is 'Learning tools purchased with Strata Coins.';
comment on table public.coin_events is 'Append-only record of coin awards and purchases.';
comment on table public.learning_notes is 'Learner-owned concept notes.';
