-- Preserve creator fields during cloud sync and require an explicit 21+ declaration.
alter table public.story_sessions add column if not exists story_setting text;
alter table public.story_sessions add column if not exists characters jsonb;
alter table public.story_sessions add column if not exists content_mode text
  check (content_mode is null or content_mode in ('safe', 'mature21'));
alter table public.story_sessions add column if not exists favorite boolean not null default false;

alter table public.profiles add column if not exists age_verified_at timestamptz;

create or replace function public.prevent_direct_adult_access_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (
    (tg_op = 'INSERT' and new.age_verified_at is not null)
    or (tg_op = 'UPDATE' and new.age_verified_at is distinct from old.age_verified_at)
  ) and current_user <> (
    select pg_get_userbyid(proowner)
    from pg_proc
    where oid = 'public.confirm_adult_access()'::regprocedure
  ) then
    raise exception 'use confirm_adult_access() to record adult access';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_adult_access on public.profiles;
create trigger protect_profile_adult_access
  before insert or update on public.profiles
  for each row execute function public.prevent_direct_adult_access_update();

create or replace function public.confirm_adult_access()
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  verified_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  insert into public.profiles (id, age_verified_at, updated_at)
  values (auth.uid(), now(), now())
  on conflict (id) do update
    set age_verified_at = coalesce(public.profiles.age_verified_at, now()),
        updated_at = now()
  returning age_verified_at into verified_at;

  if verified_at is null then
    raise exception 'unable to record adult access';
  end if;
  return verified_at;
end;
$$;

revoke all on function public.confirm_adult_access() from public;
grant execute on function public.confirm_adult_access() to authenticated;
