-- Homelytics core schema.
-- The ledger is append-only. A member's balance is the sum of points_delta.
-- Demo household ids match src/lib/data/demo-ids.ts.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  demo_mode boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  role text not null check (role in ('parent', 'child')),
  age integer check (age is null or (age >= 0 and age <= 120)),
  auth_user_id uuid,
  created_at timestamptz not null default now()
);

create table public.household_rules (
  household_id uuid primary key references public.households (id) on delete cascade,
  completion_requires_approval boolean not null default true,
  children_can_request_extra_chores boolean not null default true,
  children_can_request_custom_rewards boolean not null default true,
  bonus_challenges_enabled boolean not null default true,
  overdue_policy text not null default 'leave' check (overdue_policy in ('leave', 'rollover', 'reassign')),
  updated_at timestamptz not null default now()
);

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  description text not null default '',
  room text,
  difficulty_points integer not null check (difficulty_points > 0),
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes > 0),
  min_age integer check (min_age is null or min_age >= 0),
  suitability_tags text[] not null default '{}',
  eligible_member_ids uuid[],
  fixed_member_id uuid references public.members (id),
  recurrence jsonb not null default '{"kind":"none"}'::jsonb,
  status text not null default 'active' check (status in ('draft', 'active', 'paused', 'ended')),
  quality_criteria jsonb not null default '[]'::jsonb,
  evidence_required boolean not null default false,
  review_required boolean not null default true,
  undesirable boolean not null default false,
  points integer not null check (points >= 0),
  created_at timestamptz not null default now()
);

create table public.chore_assignments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  chore_id uuid not null references public.chores (id) on delete cascade,
  member_id uuid not null references public.members (id),
  due_on date not null,
  source text not null check (source in ('fixed', 'allocated', 'override', 'extra')),
  status text not null default 'assigned' check (status in ('assigned', 'submitted', 'approved', 'withheld', 'redo')),
  explanation text not null default '',
  created_at timestamptz not null default now(),
  unique (chore_id, due_on)
);

create table public.completions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  assignment_id uuid not null references public.chore_assignments (id) on delete cascade,
  member_id uuid not null references public.members (id),
  checked_criterion_ids text[] not null default '{}',
  note text,
  evidence_path text,
  status text not null default 'submitted' check (status in ('submitted', 'decided')),
  submitted_at timestamptz not null default now()
);

create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  completion_id uuid not null references public.completions (id) on delete cascade,
  actor_member_id uuid not null references public.members (id),
  kind text not null check (kind in ('award', 'withhold')),
  points_delta integer not null,
  reason text,
  feedback_criterion_ids text[] not null default '{}',
  evidence_path text,
  created_at timestamptz not null default now(),
  check (
    (kind = 'award' and points_delta >= 0)
    or (
      kind = 'withhold'
      and points_delta = 0
      and reason is not null
      and length(trim(reason)) > 0
    )
  )
);

create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  decision_id uuid not null references public.decisions (id) on delete cascade,
  member_id uuid not null references public.members (id),
  message text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'redo', 'maintained')),
  resolution_note text,
  resolved_by_member_id uuid references public.members (id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (status <> 'maintained' or (resolution_note is not null and length(trim(resolution_note)) > 0) or resolved_at is null)
);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  description text not null default '',
  catalogue_points integer check (catalogue_points is null or catalogue_points > 0),
  created_at timestamptz not null default now()
);

create table public.reward_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id),
  reward_id uuid references public.rewards (id),
  proposed_name text not null,
  proposed_description text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  target_points integer check (target_points is null or target_points > 0),
  conditions text,
  rejection_reason text,
  decided_by_member_id uuid references public.members (id),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (status <> 'accepted' or target_points is not null),
  check (status <> 'rejected' or (rejection_reason is not null and length(trim(rejection_reason)) > 0))
);

create table public.redemptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id),
  reward_request_id uuid references public.reward_requests (id),
  reward_id uuid references public.rewards (id),
  points_cost integer not null check (points_cost > 0),
  status text not null default 'requested' check (status in ('requested', 'approved', 'fulfilled', 'rejected', 'cancelled')),
  reason text,
  decided_by_member_id uuid references public.members (id),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  fulfilled_at timestamptz,
  check (reward_request_id is not null or reward_id is not null),
  check (status not in ('rejected') or (reason is not null and length(trim(reason)) > 0))
);

create table public.extra_chore_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id),
  note text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  assigned_chore_id uuid references public.chores (id),
  assignment_id uuid references public.chore_assignments (id),
  rejection_reason text,
  decided_by_member_id uuid references public.members (id),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (status <> 'rejected' or (rejection_reason is not null and length(trim(rejection_reason)) > 0))
);

create table public.bonus_challenges (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null,
  objective text not null,
  points integer not null check (points > 0),
  deadline date,
  eligible_member_ids uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'submitted', 'completed', 'withheld', 'cancelled')),
  created_by_member_id uuid not null references public.members (id),
  submitted_by_member_id uuid references public.members (id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.ledger_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete restrict,
  member_id uuid references public.members (id),
  actor_member_id uuid references public.members (id),
  type text not null check (type in (
    'chore_created',
    'chore_updated',
    'chore_assigned',
    'completion_submitted',
    'points_awarded',
    'points_withheld',
    'points_deducted',
    'points_adjusted',
    'appeal_submitted',
    'appeal_resolved',
    'reward_requested',
    'reward_accepted',
    'reward_rejected',
    'redemption_requested',
    'redemption_approved',
    'redemption_fulfilled',
    'redemption_rejected',
    'redemption_cancelled',
    'extra_chore_requested',
    'extra_chore_approved',
    'extra_chore_rejected',
    'bonus_challenge_created',
    'bonus_challenge_submitted',
    'bonus_challenge_completed',
    'household_rules_changed'
  )),
  status text,
  points_delta integer not null default 0,
  chore_id uuid,
  assignment_id uuid,
  completion_id uuid,
  reward_id uuid,
  reward_request_id uuid,
  redemption_id uuid,
  extra_chore_request_id uuid,
  challenge_id uuid,
  reason text,
  evidence_path text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (
    (type = 'points_awarded' and points_delta >= 0)
    or (type = 'points_withheld' and points_delta = 0 and reason is not null and length(trim(reason)) > 0)
    or (type = 'points_deducted' and points_delta < 0 and reason is not null and length(trim(reason)) > 0)
    or (type = 'points_adjusted' and points_delta <> 0 and reason is not null and length(trim(reason)) > 0)
    or (type = 'bonus_challenge_completed' and points_delta > 0)
    or (type = 'redemption_approved' and points_delta <= 0)
    or (type not in (
      'points_awarded',
      'points_withheld',
      'points_deducted',
      'points_adjusted',
      'bonus_challenge_completed',
      'redemption_approved'
    ))
  )
);

comment on table public.ledger_events is
  'Append-only activity and points stream. Balance is the sum of points_delta. Do not add a second history table.';

create unique index ledger_one_award_per_completion
  on public.ledger_events (completion_id)
  where type = 'points_awarded' and completion_id is not null;

create unique index ledger_one_challenge_award
  on public.ledger_events (challenge_id)
  where type = 'bonus_challenge_completed' and challenge_id is not null;

create unique index ledger_one_redemption_deduct
  on public.ledger_events (redemption_id)
  where type = 'redemption_approved' and redemption_id is not null;

create unique index redemptions_one_active_request
  on public.redemptions (reward_request_id)
  where reward_request_id is not null
    and status in ('requested', 'approved', 'fulfilled');

create unique index redemptions_one_active_catalogue
  on public.redemptions (member_id, reward_id)
  where reward_id is not null
    and reward_request_id is null
    and status in ('requested', 'approved', 'fulfilled');

create index members_household_idx on public.members (household_id);
create index members_auth_user_idx on public.members (auth_user_id);
create index chores_household_idx on public.chores (household_id);
create index assignments_household_due_idx on public.chore_assignments (household_id, due_on);
create index ledger_household_created_idx on public.ledger_events (household_id, created_at desc);
create index ledger_member_idx on public.ledger_events (member_id);

-- ---------------------------------------------------------------------------
-- Append-only ledger and locked reward targets
-- ---------------------------------------------------------------------------

create or replace function public.ledger_events_append_only()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Ledger events are append-only';
end;
$$;

create trigger ledger_events_no_update
  before update on public.ledger_events
  for each row execute function public.ledger_events_append_only();

create trigger ledger_events_no_delete
  before delete on public.ledger_events
  for each row execute function public.ledger_events_append_only();

create or replace function public.reward_requests_lock_target()
returns trigger
language plpgsql
as $$
begin
  if old.target_points is not null and new.target_points is distinct from old.target_points then
    raise exception 'Reward targets cannot be changed after a parent sets them';
  end if;
  return new;
end;
$$;

create trigger reward_requests_lock_target_trg
  before update on public.reward_requests
  for each row execute function public.reward_requests_lock_target();

-- ---------------------------------------------------------------------------
-- Balance
-- ---------------------------------------------------------------------------

create or replace function public.member_balance(hid uuid, mid uuid)
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(sum(points_delta), 0)::integer
  from public.ledger_events
  where household_id = hid and member_id = mid;
$$;

-- ---------------------------------------------------------------------------
-- Transactional writes (service role only)
-- ---------------------------------------------------------------------------

create or replace function public.record_week_plan(p_assignments jsonb, p_events jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.chore_assignments (
    id, household_id, chore_id, member_id, due_on, source, status, explanation
  )
  select id, household_id, chore_id, member_id, due_on, source, status, explanation
  from jsonb_to_recordset(p_assignments) as x(
    id uuid,
    household_id uuid,
    chore_id uuid,
    member_id uuid,
    due_on date,
    source text,
    status text,
    explanation text
  );

  insert into public.ledger_events (
    household_id, member_id, actor_member_id, type, status, points_delta,
    chore_id, assignment_id, reason, metadata
  )
  select
    household_id, member_id, actor_member_id, type, status, points_delta,
    chore_id, assignment_id, reason, coalesce(metadata, '{}'::jsonb)
  from jsonb_to_recordset(p_events) as x(
    household_id uuid,
    member_id uuid,
    actor_member_id uuid,
    type text,
    status text,
    points_delta integer,
    chore_id uuid,
    assignment_id uuid,
    reason text,
    metadata jsonb
  );
end;
$$;

create or replace function public.apply_completion_decision(
  p_household_id uuid,
  p_completion_id uuid,
  p_assignment_id uuid,
  p_actor_member_id uuid,
  p_kind text,
  p_points_delta integer,
  p_reason text,
  p_feedback_criterion_ids text[],
  p_evidence_path text,
  p_event_type text,
  p_member_id uuid,
  p_chore_id uuid,
  p_assignment_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  decision_id uuid;
  event_id uuid;
begin
  insert into public.decisions (
    household_id, completion_id, actor_member_id, kind, points_delta, reason,
    feedback_criterion_ids, evidence_path
  ) values (
    p_household_id, p_completion_id, p_actor_member_id, p_kind, p_points_delta, p_reason,
    coalesce(p_feedback_criterion_ids, '{}'), p_evidence_path
  )
  returning id into decision_id;

  insert into public.ledger_events (
    household_id, member_id, actor_member_id, type, status, points_delta,
    chore_id, assignment_id, completion_id, reason, evidence_path, metadata
  ) values (
    p_household_id, p_member_id, p_actor_member_id, p_event_type, p_kind, p_points_delta,
    p_chore_id, p_assignment_id, p_completion_id, p_reason, p_evidence_path, '{}'::jsonb
  )
  returning id into event_id;

  update public.completions set status = 'decided' where id = p_completion_id;
  update public.chore_assignments set status = p_assignment_status where id = p_assignment_id;

  return jsonb_build_object('decision_id', decision_id, 'event_id', event_id);
end;
$$;

create or replace function public.apply_reward_decision(
  p_request_id uuid,
  p_status text,
  p_target_points integer,
  p_conditions text,
  p_rejection_reason text,
  p_actor uuid,
  p_event_type text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.reward_requests
  set status = p_status,
      target_points = p_target_points,
      conditions = p_conditions,
      rejection_reason = p_rejection_reason,
      decided_by_member_id = p_actor,
      decided_at = now()
  where id = p_request_id;

  insert into public.ledger_events (
    household_id, member_id, actor_member_id, type, status, points_delta,
    reward_request_id, reason, metadata
  )
  select household_id, member_id, p_actor, p_event_type, p_status, 0, id, p_rejection_reason, '{}'::jsonb
  from public.reward_requests
  where id = p_request_id;
end;
$$;

create or replace function public.apply_redemption_decision(
  p_redemption_id uuid,
  p_status text,
  p_reason text,
  p_actor uuid,
  p_event_type text,
  p_points_delta integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.redemptions
  set status = p_status,
      reason = coalesce(p_reason, reason),
      decided_by_member_id = p_actor,
      decided_at = now(),
      fulfilled_at = case when p_status = 'fulfilled' then now() else fulfilled_at end
  where id = p_redemption_id;

  if p_event_type is not null then
    insert into public.ledger_events (
      household_id, member_id, actor_member_id, type, status, points_delta,
      reward_id, reward_request_id, redemption_id, reason, metadata
    )
    select
      household_id, member_id, p_actor, p_event_type, p_status, coalesce(p_points_delta, 0),
      reward_id, reward_request_id, id, p_reason, '{}'::jsonb
    from public.redemptions
    where id = p_redemption_id;
  end if;
end;
$$;

create or replace function public.apply_challenge_decision(
  p_challenge_id uuid,
  p_status text,
  p_actor uuid,
  p_member_id uuid,
  p_event_type text,
  p_points_delta integer,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bonus_challenges
  set status = p_status,
      completed_at = case when p_status = 'completed' then now() else completed_at end
  where id = p_challenge_id;

  insert into public.ledger_events (
    household_id, member_id, actor_member_id, type, status, points_delta,
    challenge_id, reason, metadata
  )
  select household_id, p_member_id, p_actor, p_event_type, p_status, p_points_delta, id, p_reason, '{}'::jsonb
  from public.bonus_challenges
  where id = p_challenge_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS helpers
-- ---------------------------------------------------------------------------

create or replace function public.app_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select household_id from public.members where auth_user_id = auth.uid();
$$;

create or replace function public.app_demo_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.households where demo_mode;
$$;

create or replace function public.app_can_read(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select hid in (select public.app_household_ids())
      or hid in (select public.app_demo_household_ids());
$$;

create or replace function public.app_is_parent(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.members
    where household_id = hid
      and auth_user_id = auth.uid()
      and role = 'parent'
  );
$$;

create or replace function public.app_member_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.members where auth_user_id = auth.uid() limit 1;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- Anon can read the demo household and cannot write.
-- Children cannot update rules, decisions, reward targets, or the ledger.
-- ---------------------------------------------------------------------------

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.household_rules enable row level security;
alter table public.chores enable row level security;
alter table public.chore_assignments enable row level security;
alter table public.completions enable row level security;
alter table public.decisions enable row level security;
alter table public.appeals enable row level security;
alter table public.rewards enable row level security;
alter table public.reward_requests enable row level security;
alter table public.redemptions enable row level security;
alter table public.extra_chore_requests enable row level security;
alter table public.bonus_challenges enable row level security;
alter table public.ledger_events enable row level security;

create policy households_read on public.households
  for select to anon, authenticated
  using (public.app_can_read(id));

create policy members_read on public.members
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy members_write_parent on public.members
  for all to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy household_rules_read on public.household_rules
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy household_rules_write_parent on public.household_rules
  for all to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy chores_read on public.chores
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy chores_write_parent on public.chores
  for all to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy assignments_read on public.chore_assignments
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy assignments_write_parent on public.chore_assignments
  for all to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy completions_read on public.completions
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy completions_insert_self on public.completions
  for insert to authenticated
  with check (member_id = public.app_member_id() and public.app_can_read(household_id));

create policy completions_update_parent on public.completions
  for update to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy decisions_read on public.decisions
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy decisions_insert_parent on public.decisions
  for insert to authenticated
  with check (public.app_is_parent(household_id));

create policy appeals_read on public.appeals
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy appeals_insert_self on public.appeals
  for insert to authenticated
  with check (
    member_id = public.app_member_id()
    and status = 'pending'
    and public.app_can_read(household_id)
  );

create policy appeals_update_parent on public.appeals
  for update to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy rewards_read on public.rewards
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy rewards_write_parent on public.rewards
  for all to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy reward_requests_read on public.reward_requests
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy reward_requests_insert_child on public.reward_requests
  for insert to authenticated
  with check (
    member_id = public.app_member_id()
    and status = 'pending'
    and target_points is null
    and public.app_can_read(household_id)
  );

create policy reward_requests_update_parent on public.reward_requests
  for update to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy redemptions_read on public.redemptions
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy redemptions_insert_self on public.redemptions
  for insert to authenticated
  with check (
    member_id = public.app_member_id()
    and status = 'requested'
    and public.app_can_read(household_id)
  );

create policy redemptions_update_parent on public.redemptions
  for update to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy redemptions_cancel_own on public.redemptions
  for update to authenticated
  using (member_id = public.app_member_id() and status = 'requested')
  with check (member_id = public.app_member_id() and status = 'cancelled');

create policy extra_requests_read on public.extra_chore_requests
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy extra_requests_insert_child on public.extra_chore_requests
  for insert to authenticated
  with check (
    member_id = public.app_member_id()
    and status = 'pending'
    and public.app_can_read(household_id)
  );

create policy extra_requests_update_parent on public.extra_chore_requests
  for update to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy challenges_read on public.bonus_challenges
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy challenges_write_parent on public.bonus_challenges
  for all to authenticated
  using (public.app_is_parent(household_id))
  with check (public.app_is_parent(household_id));

create policy ledger_read on public.ledger_events
  for select to anon, authenticated
  using (public.app_can_read(household_id));

create policy ledger_insert_parent on public.ledger_events
  for insert to authenticated
  with check (public.app_is_parent(household_id));

grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.ledger_events from anon;
revoke update, delete on public.ledger_events from authenticated, public;
revoke insert, update, delete on public.decisions from anon;
revoke update, delete on public.decisions from authenticated;

grant execute on function public.member_balance(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.app_household_ids() to anon, authenticated;
grant execute on function public.app_demo_household_ids() to anon, authenticated;
grant execute on function public.app_can_read(uuid) to anon, authenticated;
grant execute on function public.app_is_parent(uuid) to anon, authenticated;
grant execute on function public.app_member_id() to anon, authenticated;

revoke all on function public.record_week_plan(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.apply_completion_decision(uuid, uuid, uuid, uuid, text, integer, text, text[], text, text, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.apply_reward_decision(uuid, text, integer, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.apply_redemption_decision(uuid, text, text, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.apply_challenge_decision(uuid, text, uuid, uuid, text, integer, text) from public, anon, authenticated;

grant execute on function public.record_week_plan(jsonb, jsonb) to service_role;
grant execute on function public.apply_completion_decision(uuid, uuid, uuid, uuid, text, integer, text, text[], text, text, uuid, uuid, text) to service_role;
grant execute on function public.apply_reward_decision(uuid, text, integer, text, text, uuid, text) to service_role;
grant execute on function public.apply_redemption_decision(uuid, text, text, uuid, text, integer) to service_role;
grant execute on function public.apply_challenge_decision(uuid, text, uuid, uuid, text, integer, text) to service_role;

-- ---------------------------------------------------------------------------
-- Private evidence bucket. No public URLs.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence',
  'evidence',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy evidence_select_household on storage.objects
  for select to authenticated
  using (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] in (select public.app_household_ids()::text)
  );

create policy evidence_insert_household on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and (storage.foldername(name))[1] in (select public.app_household_ids()::text)
  );

-- ---------------------------------------------------------------------------
-- Demo seed. Profile switching against this household is demo mode.
-- ---------------------------------------------------------------------------

insert into public.households (id, name, demo_mode)
values ('11111111-1111-4111-8111-111111111111', 'Homelytics', true);

insert into public.members (id, household_id, name, role, age) values
  ('22222222-2222-4222-8222-222222222221', '11111111-1111-4111-8111-111111111111', 'Avery', 'parent', null),
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Riley', 'parent', null),
  ('33333333-3333-4333-8333-333333333331', '11111111-1111-4111-8111-111111111111', 'Maya', 'child', 8),
  ('33333333-3333-4333-8333-333333333332', '11111111-1111-4111-8111-111111111111', 'Jordan', 'child', 12),
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Sam', 'child', 15);

insert into public.household_rules (
  household_id,
  completion_requires_approval,
  children_can_request_extra_chores,
  children_can_request_custom_rewards,
  bonus_challenges_enabled,
  overdue_policy
) values (
  '11111111-1111-4111-8111-111111111111',
  true,
  true,
  true,
  true,
  'leave'
);

insert into public.chores (
  id, household_id, name, description, room, difficulty_points, estimated_minutes,
  min_age, recurrence, status, quality_criteria, evidence_required, review_required,
  undesirable, points, fixed_member_id
) values
  (
    '44444444-4444-4444-8444-444444444441',
    '11111111-1111-4111-8111-111111111111',
    'Make the beds',
    'Each bed is pulled up and the pillows are in place.',
    'Bedroom',
    2,
    10,
    6,
    '{"kind":"daily"}'::jsonb,
    'active',
    '[{"id":"beds-neat","label":"Blankets are pulled up"}]'::jsonb,
    false,
    true,
    false,
    2,
    null
  ),
  (
    '44444444-4444-4444-8444-444444444442',
    '11111111-1111-4111-8111-111111111111',
    'Dishes',
    'The sink is clear and the counters are wiped.',
    'Kitchen',
    5,
    20,
    10,
    '{"kind":"weekly","days":[1,3,5]}'::jsonb,
    'active',
    '[{"id":"dishes-sink","label":"The sink is empty"},{"id":"dishes-counters","label":"Counters are wiped"}]'::jsonb,
    false,
    true,
    true,
    5,
    null
  ),
  (
    '44444444-4444-4444-8444-444444444443',
    '11111111-1111-4111-8111-111111111111',
    'Take out the trash',
    'Bags are tied and the bins have fresh liners.',
    'Kitchen',
    4,
    10,
    8,
    '{"kind":"weekly","days":[2]}'::jsonb,
    'active',
    '[{"id":"trash-out","label":"Bags are outside and liners are replaced"}]'::jsonb,
    false,
    true,
    true,
    4,
    '33333333-3333-4333-8333-333333333332'
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '11111111-1111-4111-8111-111111111111',
    'Mow the lawn',
    'The grass is cut and the mower is put away.',
    'Yard',
    8,
    45,
    14,
    '{"kind":"weekly","days":[6]}'::jsonb,
    'active',
    '[{"id":"lawn-cut","label":"The grass is cut"},{"id":"lawn-stored","label":"The mower is put away"}]'::jsonb,
    false,
    true,
    false,
    8,
    null
  ),
  (
    '44444444-4444-4444-8444-444444444445',
    '11111111-1111-4111-8111-111111111111',
    'Feed the pet',
    'The bowl is filled and fresh water is out.',
    'Kitchen',
    3,
    10,
    6,
    '{"kind":"daily"}'::jsonb,
    'active',
    '[{"id":"pet-food","label":"Food is in the bowl"},{"id":"pet-water","label":"Water is fresh"}]'::jsonb,
    false,
    true,
    false,
    3,
    '33333333-3333-4333-8333-333333333331'
  );

insert into public.rewards (id, household_id, name, description, catalogue_points)
values (
  '55555555-5555-4555-8555-555555555551',
  '11111111-1111-4111-8111-111111111111',
  'Family movie night',
  'Pick the movie and the snack.',
  100
);
