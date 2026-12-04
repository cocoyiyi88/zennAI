-- Migration 0006: Memory Vault, Multi-Character Relationship Matrix & Endings, and Cross-Story OC Library
-- Idempoten: aman dijalankan di project Supabase yang sudah menjalankan 0004 & 0005.
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run

-- ===== 1. Story Session Columns for Memory Vault, Relationships & Endings =====
alter table public.story_sessions add column if not exists memory_vault jsonb not null default '[]'::jsonb;
alter table public.story_sessions add column if not exists relationships jsonb not null default '[]'::jsonb;
alter table public.story_sessions add column if not exists unlocked_endings jsonb not null default '[]'::jsonb;

-- ===== 2. Cross-Story Original Character (OC) Library =====
create table if not exists public.oc_characters (
  owner uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  role text,
  details text not null default '',
  avatar_url text,
  updated_at bigint not null,
  created_at timestamptz not null default now(),
  primary key (owner, id)
);

create index if not exists oc_characters_owner_updated_idx
  on public.oc_characters(owner, updated_at desc);

alter table public.oc_characters enable row level security;

drop policy if exists "oc_characters_select_own" on public.oc_characters;
drop policy if exists "oc_characters_insert_own" on public.oc_characters;
drop policy if exists "oc_characters_update_own" on public.oc_characters;
drop policy if exists "oc_characters_delete_own" on public.oc_characters;

create policy "oc_characters_select_own" on public.oc_characters
  for select using (auth.uid() = owner);
create policy "oc_characters_insert_own" on public.oc_characters
  for insert with check (auth.uid() = owner);
create policy "oc_characters_update_own" on public.oc_characters
  for update using (auth.uid() = owner) with check (auth.uid() = owner);
create policy "oc_characters_delete_own" on public.oc_characters
  for delete using (auth.uid() = owner);
