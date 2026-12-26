create table public.profile (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  role text,
  audiences text,
  topics text,
  hedge_phrases text[], -- null means the default list in core/measure/hedges.ts
  privacy_accepted_at timestamptz
);

create table public.scenario (
  id text primary key default gen_random_uuid()::text, -- built-in ids come from core/scenarios
  user_id uuid default auth.uid() references auth.users on delete cascade, -- null when built in
  habit text check (habit in ('rambling', 'hedging', 'freezing', 'delivery')),
  listener text not null,
  question text not null check (char_length(question) between 10 and 300),
  limit_seconds int not null check (limit_seconds in (30, 60, 90, 120)),
  check ((user_id is null) = (habit is not null))
);

create table public.rep (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  scenario_id text not null references public.scenario,
  pushback_text text,
  pushback_skipped boolean not null default false,
  abandoned_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.turn (
  id uuid primary key default gen_random_uuid(),
  rep_id uuid not null,
  user_id uuid not null default auth.uid(),
  kind text not null check (kind in ('answer', 'pushback', 'redo')),
  audio_path text,
  mime_type text not null,
  duration_ms int check (duration_ms >= 0),
  envelope real[],
  status text not null default 'pending_upload'
    check (status in ('pending_upload', 'uploaded', 'ready', 'no_speech', 'failed')),
  froze boolean not null default false,
  transcript jsonb,
  measurements jsonb,
  audio_deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (rep_id, kind),
  -- A turn always belongs to the same person as its rep.
  foreign key (rep_id, user_id) references public.rep (id, user_id) on delete cascade
);

create table public.assessment (
  id uuid primary key default gen_random_uuid(),
  rep_id uuid not null,
  user_id uuid not null default auth.uid(),
  kind text not null check (kind in ('verdict', 'redo')),
  body jsonb not null,
  focus_habit text check (focus_habit in ('rambling', 'hedging', 'freezing', 'delivery')),
  created_at timestamptz not null default now(),
  unique (rep_id, kind),
  foreign key (rep_id, user_id) references public.rep (id, user_id) on delete cascade
);

create index on public.scenario (user_id);
create index on public.rep (user_id, created_at desc);
create index on public.turn (user_id);
create index on public.assessment (user_id, created_at desc);

-- Signed-out requests get nothing, whatever the project's default grants are.
revoke all on public.profile, public.scenario, public.rep, public.turn, public.assessment from anon, authenticated;
grant select, insert, update, delete
  on public.profile, public.scenario, public.rep, public.turn, public.assessment to authenticated, service_role;

alter table public.profile enable row level security;
alter table public.scenario enable row level security;
alter table public.rep enable row level security;
alter table public.turn enable row level security;
alter table public.assessment enable row level security;

create policy own on public.profile to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.scenario to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy built_in on public.scenario for select to authenticated using (user_id is null);
create policy own on public.rep to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.turn to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.assessment to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Recordings are stored at {user_id}/{turn_id}. Two and a half minutes of audio is about 2.5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recordings', 'recordings', false, 10485760, array['audio/mp4', 'audio/m4a', 'audio/x-m4a']);

create policy own_recordings on storage.objects to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);
