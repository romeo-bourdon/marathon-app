# Phase 3 — En ligne et sur le téléphone (D35)

Organisation (D34) : le QG code ce qui ne demande pas le Mac ; Claude Code sur le Mac fait ce qui touche la base locale.
Début de session : `/reprendre`. Fin : `/cloture`.

Déjà fait par le QG (2026-12-03) : manifeste PWA + icônes, lanceur qui synchronise au démarrage.

---

## P3-M1 — Comptes en ligne (Roméo, 15 min, guidé par le QG)

Gratuit tous les deux. **Ne colle jamais une clé ni un mot de passe dans un chat.**

1. **Supabase** : supabase.com → *Sign in with GitHub* → *New project* :
   - nom `target-42`, région **Europe (Paris ou Francfort)** ;
   - mot de passe de base de données : clique *Generate*, **range-le dans ton gestionnaire de mots de passe**.
   - Une fois créé : *Project Settings → General* → note le **Project ID** (« ref », ~20 lettres). Le reste, Claude Code le lira lui-même.
   - ⚠️ Plan gratuit : un projet sans activité pendant 7 jours est mis en pause. La synchro quotidienne (P3-M3) le garde actif.
2. **Vercel** : vercel.com → *Sign up with GitHub* (plan *Hobby*) → *Add New → Project* → importe `romeobourdon-web/marathon-app`. Si un premier déploiement échoue (variables manquantes), c'est normal : P3-M2 les ajoute.
3. Dis au QG : « P3-M1 fait », avec le Project ID Supabase et l'adresse Vercel (ex. `marathon-app-xxx.vercel.app`). Ce ne sont pas des secrets.

---

## P3-M2 — Mise en ligne · Claude Code sur le Mac · Opus

Ressources créées le 2026-12-04 (pas des secrets) :
- Supabase : organisation « Romeo » (plan Free), projet **target-42**, ref **`lpuvipovbactgsvtuido`**, URL `https://lpuvipovbactgsvtuido.supabase.co`, région eu-west-1 (Irlande). Accès API et RLS automatiques activés sur les nouvelles tables. Mot de passe de la base : chez Roméo (gestionnaire de mots de passe), à saisir dans le terminal quand la CLI le demande.
- Vercel : équipe **gamma** (`gamma3005`, plan Hobby), projet **target-42** importé depuis `romeobourdon-web/marathon-app` (branche `main`), **pas encore déployé** (aucune variable). L'adresse `*.vercel.app` sera attribuée au premier déploiement. Ne pas ajouter l'intégration « Supabase » de Vercel (elle créerait un autre projet).

Avant : Docker ouvert, base locale démarrée, `npm run db:backup`.

```
/reprendre, puis mission P3-M2 de docs/missions/phase-3.md (plan validé par le QG, D12, D34, D35).
But : l'app tourne en ligne sur Vercel avec Supabase cloud et toutes mes données, protégée par une vraie connexion.
1. Supabase cloud : npx supabase login, npx supabase link --project-ref <ref donné par Roméo>, puis npx supabase db push (toutes les migrations). Dans le tableau de bord Supabase (ou via la CLI) : inscriptions désactivées, Site URL = l'adresse Vercel.
2. Compte en ligne : crée l'utilisateur de Roméo dans Supabase cloud (e-mail : demande-le à Roméo ; mot de passe : généré, à lui donner une seule fois dans le terminal, jamais commité).
3. Copie des données : scripts/cloud-copy.ts + npm run cloud:copy. Lit la base locale (clé secrète locale) et écrit dans la base cloud (clé secrète cloud lue dans .env.cloud, fichier ignoré par git), table par table dans l'ordre des clés étrangères, en remplaçant user_id par l'id du compte en ligne. Idempotent. Vérifie que les nombres de lignes sont identiques pour chaque table et affiche le tableau.
4. Vercel : variables d'environnement (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, GARMIN_PERSONAL_API_KEY ; PAS d'AUTO_LOGIN ni de SEED_*). Utilise la CLI Vercel (npx vercel, annonce-la) ou guide Roméo dans l'interface. Déploie.
5. Vérifie en ligne : /login s'affiche, connexion OK, les 5 onglets montrent les mêmes chiffres qu'en local, /manifest.webmanifest et les icônes répondent sans connexion. Une page sans session renvoie vers /login.
6. Docs : ARCHITECTURE.md §6 (environnements), README (« Production »), .env.example (.env.cloud), STATUS.md. /cloture.
Interdits : aucune clé dans le repo ; ne touche pas à la base locale (lecture seule) ; pas de db:reset.
```
**Fin :** l'app répond sur l'adresse Vercel avec les vraies données, derrière la connexion ; nombres de lignes identiques local / cloud.

---

## P3-M3 — Synchro automatique · QG (code) + Roméo (une variable à ajouter dans Vercel)

- Route `/api/cron/sync` protégée par `CRON_SECRET` (en-tête `Authorization: Bearer`), qui lance la synchro Garmin (logique de `scripts/sync.ts` déplacée dans un module partagé) ; `vercel.json` : tâche planifiée 1×/jour (limite du plan gratuit).
- Bouton « Synchroniser » sur Aujourd'hui (server action, même module).
- Import des sorties Strava (D36) sans le Mac : le QG pousse `data/imports/strava-phone-runs.json`, la synchro en ligne l'importe aussi.
- Fin : une sortie apparaît dans l'app en ligne le lendemain sans rien lancer ; le bouton fonctionne.

## P3-M4 — Sur l'iPhone · Roméo

Safari → adresse Vercel → se connecter → bouton Partager → **« Sur l'écran d'accueil »**. Puis une semaine d'usage : questionnaire du matin chaque jour, ressenti après chaque séance. Noter ce qui gêne → QG.

## P3-M5 — Accès tuteur · à préparer au QG

Compte en lecture seule (RLS : lecture des données de Roméo, aucune écriture), actions d'écriture masquées (DESIGN.md §3).
