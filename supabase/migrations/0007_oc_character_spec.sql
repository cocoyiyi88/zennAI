-- Migration 0007: Store structured OC character attributes (appearance, traits, voice, relation, secret)
-- Idempoten: aman dijalankan di project Supabase yang sudah menjalankan 0006.
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New query -> Run

alter table public.oc_characters add column if not exists spec jsonb;
