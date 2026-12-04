-- Migration 0008: Dynamic Original Catalog Stories & Admin Publisher Role
-- Idempoten: aman dijalankan di project Supabase yang sudah menjalankan 0004-0007.
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run

-- ===== 1. Catalog Admin Allowlist =====
create table if not exists public.app_admins (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

-- Tidak ada policy SELECT/INSERT/UPDATE/DELETE publik untuk app_admins:
-- hanya bisa dicek lewat fungsi security definer di bawah atau Service Role di server.

create or replace function public.is_catalog_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from public.app_admins a
      where lower(trim(a.email)) in (
        lower(trim(coalesce(auth.jwt() ->> 'email', ''))),
        coalesce((select lower(trim(u.email)) from auth.users u where u.id = auth.uid()), '')
      )
      and lower(trim(a.email)) <> ''
    );
$$;

revoke all on function public.is_catalog_admin() from public;
grant execute on function public.is_catalog_admin() to authenticated;

drop policy if exists "Users can read own admin status" on public.app_admins;
create policy "Users can read own admin status"
  on public.app_admins for select
  to authenticated
  using (
    lower(trim(email)) in (
      lower(trim(coalesce(auth.jwt() ->> 'email', ''))),
      coalesce((select lower(trim(u.email)) from auth.users u where u.id = auth.uid()), '')
    )
  );

-- ===== 2. Dynamic Original Catalog Stories =====
create table if not exists public.catalog_stories (
  slug text primary key,
  title text not null,
  title_id text,
  description text not null,
  description_id text,
  cover_image text not null,
  audience text not null default 'all' check (audience in ('female', 'male', 'all')),
  tags jsonb not null default '[]'::jsonb,
  published_at bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists catalog_stories_published_idx
  on public.catalog_stories(published_at desc);

alter table public.catalog_stories enable row level security;

drop policy if exists "catalog_stories_select_all" on public.catalog_stories;
drop policy if exists "catalog_stories_insert_admin" on public.catalog_stories;
drop policy if exists "catalog_stories_update_admin" on public.catalog_stories;
drop policy if exists "catalog_stories_delete_admin" on public.catalog_stories;

create policy "catalog_stories_select_all" on public.catalog_stories
  for select using (true);
create policy "catalog_stories_insert_admin" on public.catalog_stories
  for insert with check (public.is_catalog_admin());
create policy "catalog_stories_update_admin" on public.catalog_stories
  for update using (public.is_catalog_admin()) with check (public.is_catalog_admin());
create policy "catalog_stories_delete_admin" on public.catalog_stories
  for delete using (public.is_catalog_admin());

-- PENTING: Setelah menjalankan SQL ini, daftarkan 1x email Google/Login adminmu dengan query:
-- insert into public.app_admins (email) values ('EMAIL_ADMIN_KAMU@gmail.com') on conflict do nothing;
