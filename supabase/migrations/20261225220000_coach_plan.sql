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
