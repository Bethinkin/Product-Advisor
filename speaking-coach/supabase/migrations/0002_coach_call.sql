-- A coach call in progress. One row per result, so a double tap or a lost connection pays for one call.
create table public.coach_call (
  rep_id uuid not null,
  user_id uuid not null default auth.uid(),
  kind text not null check (kind in ('pushback', 'verdict', 'redo')),
  claimed_at timestamptz not null default now(),
  primary key (rep_id, kind),
  foreign key (rep_id, user_id) references public.rep (id, user_id) on delete cascade
);

revoke all on public.coach_call from anon, authenticated;
grant select, insert, update, delete on public.coach_call to authenticated, service_role;
alter table public.coach_call enable row level security;
create policy own on public.coach_call to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- True when the caller should make the call. The server gives up after 80 seconds, so an older claim is dead.
create function public.claim_coach_call(rep uuid, call_kind text) returns boolean
language sql security invoker set search_path = '' as $$
  with claim as (
    insert into public.coach_call (rep_id, kind) values (rep, call_kind)
    on conflict (rep_id, kind) do update set claimed_at = now()
      where coach_call.claimed_at < now() - interval '90 seconds'
    returning 1
  )
  select exists (select 1 from claim);
$$;
revoke execute on function public.claim_coach_call from public, anon;
grant execute on function public.claim_coach_call to authenticated;
