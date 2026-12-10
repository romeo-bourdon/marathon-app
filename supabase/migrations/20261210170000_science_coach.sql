-- D42 : douleur 0–10, signes d'alerte, réglages du moteur scientifique. D40 : historique du coach.

-- ── Douleur sur 0–10 (anciennes valeurs 1–5 converties : round((v − 1) × 2,5)) ──
alter table public.journal_entry drop constraint if exists journal_entry_pain_check;
update public.journal_entry set pain = round((pain - 1) * 2.5) where pain is not null;
alter table public.journal_entry add constraint journal_entry_pain_check check (pain between 0 and 10);

alter table public.daily_checkin drop constraint if exists daily_checkin_soreness_check;
alter table public.daily_checkin drop constraint if exists daily_checkin_pain_check;
update public.daily_checkin set pain = round((pain - 1) * 2.5) where pain is not null;
alter table public.daily_checkin add constraint daily_checkin_pain_check check (pain between 0 and 10);

-- ── Signes d'alerte après séance (A1) ──
alter table public.journal_entry
  add column red_flags text[] not null default '{}'
  check (red_flags <@ array['snap', 'sudden_pain', 'tiptoe']::text[]);

-- ── Réglages du moteur : surcharges de DEFAULT_SCIENCE_PARAMS (src/engine/science/params.ts) ──
alter table public.athlete_profile add column science_params jsonb not null default '{}'::jsonb;
update public.athlete_profile set hr_max = 190;

-- ── Coach IA : historique des messages ──
create table public.coach_message (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 20000),
  created_at timestamptz not null default now()
);
create index coach_message_user_created on public.coach_message (user_id, created_at);

alter table public.coach_message enable row level security;
create policy owner_only on public.coach_message for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.coach_message to authenticated;
grant all on public.coach_message to service_role;
revoke all on public.coach_message from anon;
