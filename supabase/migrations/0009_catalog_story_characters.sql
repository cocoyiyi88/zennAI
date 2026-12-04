-- 0009: Store story sub-category (female/male/bl/gl) & character roster on catalog_stories
alter table public.catalog_stories
  add column if not exists category text default 'all',
  add column if not exists characters jsonb not null default '[]'::jsonb;
