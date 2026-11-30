create table public.member_activity (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  last_seen_at timestamptz not null
);

create index member_activity_household_id_idx on public.member_activity (household_id);
alter table public.member_activity enable row level security;

revoke all on public.member_activity from public, anon, authenticated;
grant select on public.member_activity to authenticated;

create policy "Household members can read member activity"
  on public.member_activity for select to authenticated
  using (household_id = (select public.get_my_household_id()));

create function public.record_member_activity(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_id uuid := auth.uid();
begin
  -- Serialize against membership changes so a request from an old tab cannot
  -- recreate the activity row in the former household.
  perform 1 from public.profiles
  where id = v_profile_id and household_id = p_household_id
  for share;

  if not found then
    raise exception 'Not a member of this household' using errcode = '42501';
  end if;

  insert into public.member_activity as activity (profile_id, household_id, last_seen_at)
  values (v_profile_id, p_household_id, statement_timestamp())
  on conflict (profile_id) do update set last_seen_at = excluded.last_seen_at
  -- Coalesce requests from multiple foreground tabs without increasing WAL traffic.
  where activity.last_seen_at <= excluded.last_seen_at - interval '30 seconds';
end;
$$;

revoke all on function public.record_member_activity(uuid) from public, anon, authenticated;
grant execute on function public.record_member_activity(uuid) to authenticated;

create function public.clear_departed_member_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.member_activity where profile_id = old.id;
  return new;
end;
$$;

revoke all on function public.clear_departed_member_activity() from public, anon, authenticated;

create trigger clear_departed_member_activity
  after update of household_id on public.profiles
  for each row when (old.household_id is distinct from new.household_id)
  execute function public.clear_departed_member_activity();

alter table public.member_activity replica identity full;
alter publication supabase_realtime add table public.member_activity;
