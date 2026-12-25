# Architecture

## 1. Deux mondes à ne pas mélanger

| | L'usine (construire) | Le produit (utiliser) |
|---|---|---|
| Quand | Pendant le développement | Quand Roméo ouvre l'app |
| Qui | Roméo (décide), QG = projet Claude (architecte), Claude Code (atelier) | Le code : connecteurs, engine, planner, coach, UI |
| Mémoire | `docs/` dans ce repo | Base de données |

Seul pont entre QG et atelier : les fichiers `docs/`.
L'ingénieur et le coach **ne sont pas des conversations Claude** : ce sont des modules du produit.

## 2. Flux du produit

```
Montre Garmin → Garmin Connect Personal API (D13)
   │
src/connectors/  ── récupère activités, séries temporelles, bien-être (VFC, sommeil, FC repos) (phase 1)
   │
src/db/ (Supabase · Postgres) ── types, accès aux données (repository), seed
   │
src/engine/      ── « l'ingénieur » : calcule les métriques (code pur, testé)
   │
src/planner/     ── génère le plan (phases → semaines → séances), liaison prévu↔réalisé, règles d'adaptation
   │
src/coach/       ── « le coach » : API Claude, lit les données via des outils, explique, propose (phase 3)
   │
src/app/ + src/components/ ── interface (PWA mobile d'abord)
```

Tout le code applicatif est sous `src/` (alias d'import `@/*` → `src/*`). Les migrations SQL sont à la racine, dans `supabase/`.
Un dossier n'est créé que lorsqu'il reçoit du code (pas de dossier vide).
## 3. Modules

| Dossier | Rôle | Règles |
|---|---|---|
| `src/connectors/` | Accès aux sources : Garmin Personal API (D13) ; import des sorties au téléphone (`phone-import.ts`, D32) ; saisie manuelle d'une sortie (`manual.ts`, D18) | Types neutres en sortie (`NeutralActivity`…). Aucun autre module ne connaît Garmin ni Strava. Lecture seule côté sources. |
| `src/db/` | `types.ts` (types des données), `repository.ts` (seul point d'accès aux données : lectures des écrans, écritures des formulaires et de la synchro), `mappers.ts`, `relink.ts` (recalcul des liaisons, partagé par la synchro, l'import et la saisie manuelle), `seed/` | `seed/reference.ts` = données réelles de référence (course, profil athlète, zones). `seed/mock/` = données fictives (score de forme démo, page `/design`), et seulement là. Écritures depuis l'app : session de l'utilisateur (RLS) ; `relink` et les scripts : client admin, côté serveur uniquement. |
| `supabase/` (racine) | Migrations SQL et configuration Supabase CLI — phase 1 | Migrations versionnées. |
| `src/sync/` | Synchro partagée (D39) : Garmin (`syncGarmin`, FIT plafonnés par passage) + sorties téléphone (`importPhoneRuns`) + `syncAll`. Utilisée par les scripts, `/api/cron/sync` et le bouton « Synchroniser » | Orchestre `connectors/`, `db/` et `engine/`, sans logique métier. Stockage injecté (`SyncStore`) pour les tests. |
| `scripts/` (racine) | Commandes ponctuelles : sonde Garmin, seed, `npm run sync`, `npm run import:phone`, `npm run cloud:copy`, lanceur `npm run app` | Pas de logique métier : appellent `src/sync`, `connectors/` et `db/`. |
| `samples/` (racine) | Réponses brutes de l'API pour l'exploration | **Ignoré par git**, jamais commité (traces GPS). |
| `src/engine/` | Calculs : écarts, statuts, pourcentages ; plus tard temps par zone, charge, forme/fatigue, découplage FC/allure, prédictions | Fonctions pures, pas de réseau ni de base de données, tests obligatoires (`*.test.ts`, vitest). Formules référencées dans `SCIENCE.md` (à venir). |
| `src/planner/` | Génération du plan (`buildPlan`), calendrier (semaine courante, phases), liaison prévu↔réalisé (`link.ts`, D28 à D30), résumés de semaine, données des écrans : `today.ts` (Aujourd'hui), `feed.ts` (Séances), `plan-view.ts` (Plan), `events.ts` (Échéances) ; plus tard règles d'adaptation | Fonctions pures qui reçoivent les données en argument. Le plan est une donnée, pas du texte (voir D11). |
| `src/coach/` | Coach IA : `context.ts` (contexte chiffré), `load.ts` (chargement), `tools.ts` (outils), `session.ts` (faits d'une séance), `model.ts` (Gemini, Groq) | Outils en lecture seule + un outil « proposer une modification », toujours validée par Roméo. |
| `src/lib/` | Utilitaires neutres : dates (`dates.ts`), formatage d'affichage (`format.ts`), lecture des champs de formulaire (`form.ts`) | Fonctions pures, sans notion métier. |
| `src/app/`, `src/components/` | Écrans : `/` Aujourd'hui, `/plan`, `/seances` (+ `/seances/[id]`, `/seances/ajout`), `/journal` (+ `/journal/matin`, `/journal/saisie`), `/echeances` (+ `/echeances/ajout`), `/design`, `/login`. Design system v2.2 dans `src/components/ui/` : les 13 composants de `DESIGN.md` §5 + `AppNav`, `BottomNav`, `Sheet` (formulaire : écran plein sur téléphone, panneau 480 px sur PC, D33), correspondances de tons (`session-type.ts`, `week-status.ts`, `tone.ts`). Enregistrements par server actions (`actions.ts` de chaque écran). | Aucun calcul métier dans l'UI : les écrans appellent `db/repository`, `planner/`, `engine/` et `lib/`, puis affichent. Les composants `ui/` reçoivent tout en props et n'importent jamais `db/`, `engine/` ni `planner/` (seulement leurs types). Le prototype v0 a été retiré (D25, P2-M9). |

### Règles de dépendance
- `engine/`, `planner/` et `lib/` ne lisent jamais la base ni le réseau : les données leur sont passées en argument.
- `db/repository.ts` est le seul module qui sait d'où viennent les données (Supabase local ; `seed/` pour l'initialisation).
- Le plan est **généré** par `planner/buildPlan` à partir de `seed/reference.ts`, puis inséré en base. Ensuite, c'est la base qui fait foi (D11).

## 4. Modèle de données (V1 — D14, ajusté après la sonde M1 : D19 à D21, voir `GARMIN.md`)

Principes : `user_id` + RLS sur chaque table · mesures brutes uniquement (m, s, m/s, bpm) · écarts, allures et statuts **calculés** par `engine/` et `planner/`, jamais stockés · `text` + `CHECK` plutôt que des enums · une table n'est créée que quand elle sert.

```
── Référence ─────────────────────────────────────────
athlete_profile   user_id PK · hr_max · hr_rest? · zones jsonb (TrainingZones) · goal_event_id → event
event             id · name · date · distance_m · target_time_s · priority (A/B/C)
                  · kind (race|test, D33) · activity_id? → activity (résultat d'une échéance passée, D33)

── Prévu (D11 : généré par buildPlan, puis la base fait foi) ──
plan              id · name · start_date · is_active · generator_version
plan_phase        id · plan_id → plan · code (base|construction|specifique|affutage) · name · goal · week_from · week_to
planned_session   id · plan_id → plan · phase_id → plan_phase · date · week · type (SessionType)
                  · title · details · distance_m · pace_min_s_km · pace_max_s_km · hr_min · hr_max
                  · origin (generator|manual|coach) · updated_at

── Réalisé (source : Garmin, D13) ─────────────────────
activity          id · source (garmin|fit_file|manual|mock) · source_id · UNIQUE(source, source_id)
                  (manual : import téléphone « strava:<id> », D32, ou saisie dans l'app « manual:<uuid> », D18)
                  · start_time timestamptz · local_date · sport · distance_m · moving_time_s · elapsed_time_s
                  · avg_hr · max_hr · avg_speed_mps · elevation_gain_m
                  · device_rpe? · device_feel? (ressenti saisi sur la montre, D20) · raw jsonb (GPS conservé, D19)
activity_stream   activity_id PK → activity · time_s[] · distance_m[] · hr[] · speed_mps[] · altitude_m[] · cadence[] · lat[] · lng[]
wellness          (user_id, date) PK · resting_hr · hrv_ms · sleep_s · sleep_score · raw jsonb
sync_run          id · source · started_at · finished_at · status · range_from · range_to · upserted · error

── Liaison & ressenti ────────────────────────────────
session_link      id · planned_session_id → planned_session · activity_id → activity (UNIQUE) · method (auto|manual)
journal_entry     id · activity_id? → activity (UNIQUE) · planned_session_id? → planned_session (UNIQUE)
                  · CHECK (au moins un des deux) · feeling 1-5 · rpe 1-10 · pain 1-5 (douleur Achille, D33)
                  · comment text · pain_note · created_at · updated_at
daily_checkin     (user_id, date) PK · fatigue 1-5 · sleep_quality 1-5 · pain 1-5 (douleur Achille ; ex-soreness, P2-M6)
                  · motivation 1-5 · note (ex-pain_note, P2-M6)
```

Relations : plan 1→n plan_phase 1→n planned_session ; planned_session 1→0..n activity (via session_link, ex. double footing) ; activity 1→0..1 journal_entry ; une séance prévue **non faite** peut aussi avoir un journal (raison de l'écart, D08/D20).

Synchro (D21) : toutes les activités Garmin sont importées avec leur `sport` ; `engine/` et l'UI filtrent la course (`running`, `treadmill_running`). Les données de bien-être sont éparses (VFC depuis le 2026-05-17, peu de nuits de sommeil) : `engine/` gère les jours manquants sans interpolation silencieuse (D04).

Coach (D43, D44) :
- `coach_message` — historique du chat
- `plan_change` — modifications du plan proposées par le coach : avant, après, raison, décision de Roméo
- `session_analysis` — analyse IA d'une séance, texte explicatif sans nouveau chiffre (D04, D07, D20)

Plus tard (créées quand elles servent) :
- `activity_metrics` — seulement si le calcul à la volée par `engine/` devient trop lent

## 5. Stack
- Next.js + TypeScript + Tailwind
- Supabase : Postgres + authentification (local via Supabase CLI, puis cloud)
- Vercel pour la mise en ligne (phase 4)
- PWA : installable sur le téléphone (une app native seulement si un besoin réel apparaît)
- API Claude pour le coach (phase 3)

## 6. Environnements
1. **Local** : `npm run dev` + Supabase local (Docker Desktop requis) ; `npm test` pour les tests ; `npm run sync` pour importer depuis Garmin. Connexion automatique (`AUTO_LOGIN`, D26).
2. **En ligne** (P3-M2) : https://target-42.vercel.app — GitHub `main` → Vercel (projet `target-42`, équipe `gamma3005`, déploiement à chaque push) + Supabase cloud (projet `target-42`, ref `lpuvipovbactgsvtuido`). Vraie connexion par e-mail + mot de passe, inscriptions fermées, pas d'`AUTO_LOGIN`.
   - Schéma : `npx supabase db push --remote` (la CLI v3 vise la base locale par défaut).
   - Données : `npm run cloud:copy` a copié la base locale vers le cloud à la mise en ligne (P3-M2). Plus à lancer depuis D39 (la base locale n'est plus synchronisée avec le cloud).
   - **Source de vérité = le cloud** (D38).
   - Synchro en ligne (D39) : tâche planifiée Vercel tous les jours à 05:00 UTC (`vercel.json` → `GET /api/cron/sync`, `Authorization: Bearer CRON_SECRET`, sinon 401 ; route exclue du proxy de connexion) et bouton « Synchroniser » sur Aujourd'hui (server action). Garmin sur 14 jours + `data/imports/strava-phone-runs.json` (inclus dans le déploiement). Au plus 15 FIT par passage (fonction limitée à 60 s), la suite au passage suivant.

Secrets : `.env.local` (local), `.env.cloud` (clés du cloud pour `cloud:copy`), variables d'environnement Vercel en ligne (Production : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `GARMIN_PERSONAL_API_KEY`, `CRON_SECRET`). Jamais dans le repo.
