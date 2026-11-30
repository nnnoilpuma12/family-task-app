begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into public.households (id, name)
values ('b2000000-0000-0000-0000-000000000002', 'Outside household');

insert into auth.users (id, email) values
  ('a2000000-0000-0000-0000-000000000002', 'activity-partner@example.com'),
  ('a2000000-0000-0000-0000-000000000003', 'activity-outsider@example.com');

update public.profiles set household_id = 'b0000000-0000-0000-0000-000000000001'
where id = 'a2000000-0000-0000-0000-000000000002';
update public.profiles set household_id = 'b2000000-0000-0000-0000-000000000002'
where id = 'a2000000-0000-0000-0000-000000000003';

set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';

select lives_ok(
  $$ select public.record_member_activity('b0000000-0000-0000-0000-000000000001') $$,
  'a member can record activity for their own account');

select ok((select last_seen_at between now() and clock_timestamp()
  from public.member_activity where profile_id = auth.uid()),
  'the first activity row uses a timestamp assigned by the database');

select throws_ok(
  $$ select public.record_member_activity('b2000000-0000-0000-0000-000000000002') $$,
  '42501', 'Not a member of this household', 'a client cannot record activity in another household');

set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000002';
select is((select count(*) from public.member_activity), 1::bigint,
  'a partner can read activity from the same household');

select throws_ok(
  $$ update public.member_activity set last_seen_at = '2099-01-01' $$,
  '42501', 'permission denied for table member_activity', 'a partner cannot overwrite another timestamp');

set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000003';
select is((select count(*) from public.member_activity), 0::bigint,
  'the activity is invisible to another household');

set local role anon;
select throws_ok(
  $$ select public.record_member_activity('b0000000-0000-0000-0000-000000000001') $$,
  '42501', 'permission denied for function record_member_activity', 'anonymous activity recording is disabled');

reset role;
update public.member_activity set last_seen_at = '2000-01-01'
where profile_id = 'a0000000-0000-0000-0000-000000000001';

set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
select lives_ok(
  $$ select public.record_member_activity('b0000000-0000-0000-0000-000000000001') $$,
  'a later heartbeat updates the existing row');
select ok((select last_seen_at between now() and clock_timestamp()
  from public.member_activity where profile_id = auth.uid()),
  'the heartbeat replaces the old timestamp with the latest database time');

reset role;
update public.profiles set household_id = 'b2000000-0000-0000-0000-000000000002'
where id = 'a0000000-0000-0000-0000-000000000001';
select is((select count(*) from public.member_activity), 0::bigint,
  'changing households clears the previous activity row');

set local role authenticated;
select throws_ok(
  $$ select public.record_member_activity('b0000000-0000-0000-0000-000000000001') $$,
  '42501', 'Not a member of this household', 'a stale tab cannot recreate an activity row after a move');

select * from finish();
rollback;
