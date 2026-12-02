-- Migration 0004: zennAI Next.js v2 Auth (Email + Google OAuth) & Cloud Progress Sync
-- Idempoten: aman dijalankan di project Supabase baru maupun project lama (0001-0003).
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run

-- ===== 1. Profiles table & columns =====
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  persona_name text not null default 'Zenn',
  persona_bio text not null default 'Cerdik, tenang, dan penuh rasa ingin tahu',
  safe_mode boolean not null default true,
  image_gen boolean not null default true,
  model text not null default 'gemini-3-flash-preview',
  story_preference integer not null default 2,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists persona_name text not null default 'Zenn';
alter table public.profiles add column if not exists persona_bio text not null default 'Cerdik, tenang, dan penuh rasa ingin tahu';
alter table public.profiles add column if not exists safe_mode boolean not null default true;
alter table public.profiles add column if not exists image_gen boolean not null default true;
alter table public.profiles add column if not exists model text not null default 'gemini-3-flash-preview';
alter table public.profiles add column if not exists story_preference integer not null default 2;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
alter table public.profiles add column if not exists created_at timestamptz not null default now();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ===== 2. Trigger auto-create profile on Email / Google signup =====
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta_name text;
  meta_avatar text;
begin
  meta_name := nullif(trim(coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    ''
  )), '');
  meta_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture',
    ''
  )), '');

  insert into public.profiles (id, email, display_name, avatar_url, persona_name)
  values (
    new.id,
    new.email,
    meta_name,
    meta_avatar,
    coalesce(meta_name, 'Zenn')
  )
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== 3. Story sessions table for zennAI v2 =====
create table if not exists public.story_sessions (
  owner uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  title text not null,
  description text not null default '',
  cover_image text not null default '',
  custom_prompt text,
  messages jsonb not null default '[]'::jsonb,
  turns integer not null default 0,
  affection integer not null default 15,
  updated_at bigint not null,
  created_at timestamptz not null default now(),
  primary key (owner, session_id)
);

create index if not exists story_sessions_owner_updated_idx
  on public.story_sessions(owner, updated_at desc);

alter table public.story_sessions enable row level security;

drop policy if exists "story_sessions_select_own" on public.story_sessions;
drop policy if exists "story_sessions_insert_own" on public.story_sessions;
drop policy if exists "story_sessions_update_own" on public.story_sessions;
drop policy if exists "story_sessions_delete_own" on public.story_sessions;

create policy "story_sessions_select_own" on public.story_sessions
  for select using (auth.uid() = owner);
create policy "story_sessions_insert_own" on public.story_sessions
  for insert with check (auth.uid() = owner);
create policy "story_sessions_update_own" on public.story_sessions
  for update using (auth.uid() = owner) with check (auth.uid() = owner);
create policy "story_sessions_delete_own" on public.story_sessions
  for delete using (auth.uid() = owner);
