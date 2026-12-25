-- Mise en ligne de la phase 4 (D43, D44) : à coller UNE fois dans Supabase → SQL Editor → Run.
-- Tout passe ou rien ne change (transaction). Les tables modifiées sont d'abord copiées dans le schéma backup_phase4.
-- Contenu : les migrations 20261210170000 et 20261225220000, inscrites dans l'historique de la CLI.
begin;

do $$ begin
  if to_regclass('public.coach_message') is not null then
    raise exception 'Déjà appliquée (au moins en partie) : rien n''a été changé.';
  end if;
end $$;

create schema backup_phase4;
create table backup_phase4.journal_entry as table public.journal_entry;
create table backup_phase4.daily_checkin as table public.daily_checkin;
create table backup_phase4.planned_session as table public.planned_session;
create table backup_phase4.athlete_profile as table public.athlete_profile;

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

-- D44 : le coach propose, Roméo valide (D07) ; analyse IA de chaque séance (D20) ; cibles FC recalées sur 190 bpm (D42).

-- ── Modifications du plan proposées par le coach, avec leur trace (D11) ──
create table public.plan_change (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  planned_session_id uuid not null references public.planned_session (id) on delete cascade,
  status text not null default 'proposed' check (status in ('proposed', 'accepted', 'refused', 'replaced')),
  before jsonb not null,
  after jsonb not null,
  reason text not null check (length(reason) <= 1000),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index plan_change_user_status on public.plan_change (user_id, status, created_at);

-- ── Analyse IA d'une séance : texte explicatif, aucun chiffre nouveau (D04, D20) ──
create table public.session_analysis (
  activity_id uuid primary key references public.activity (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (length(content) <= 20000),
  model text not null,
  created_at timestamptz not null default now()
);

do $$
declare
  t text;
begin
  foreach t in array array['plan_change', 'session_analysis']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy owner_only on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t
    );
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;

-- ── Cibles FC : FC max 185 → 190 (D42), mêmes pourcentages que src/db/seed/reference.ts ──
-- Seules les séances générées à venir changent : le prévu des séances passées reste tel qu'il a été couru.
with hr(type, lo, hi) as (
  values ('recup', 118, 135), ('ef', 131, 146), ('sortie-longue', 135, 148), ('allure', 156, 163),
         ('seuil', 165, 173), ('fractionne', 173, 184), ('course', 156, 167)
)
update public.planned_session s
set hr_min = hr.lo, hr_max = hr.hi,
    details = replace(replace(s.details, 'rester sous 142', 'rester sous 146'), 'FC sous 144', 'FC sous 148')
from hr
where s.type = hr.type and s.origin = 'generator' and s.date >= current_date;

update public.athlete_profile p
set zones = (
  select jsonb_object_agg(z.key, case when h.type is null then z.value
    else jsonb_set(z.value, '{hr}', jsonb_build_object('min', h.lo, 'max', h.hi)) end)
  from jsonb_each(p.zones) z
  left join (values ('recup', 118, 135), ('ef', 131, 146), ('sortie-longue', 135, 148), ('allure', 156, 163),
                    ('seuil', 165, 173), ('fractionne', 173, 184), ('course', 156, 167)) h(type, lo, hi) on h.type = z.key
)
where jsonb_typeof(p.zones) = 'object' and p.zones <> '{}'::jsonb;

create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name)
values ('20261210170000', 'science_coach'), ('20261225220000', 'coach_plan')
on conflict (version) do nothing;

notify pgrst, 'reload schema';
commit;

select 'Mise en ligne prête : tu peux dire « c''est fait » à Claude' as resultat;
