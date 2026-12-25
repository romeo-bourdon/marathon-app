# STATUS — où en est Target 42

> **À lire en premier par toute nouvelle session** (QG ou Claude Code), juste après CLAUDE.md.
> **À mettre à jour à la fin de chaque session** (commande `/cloture`). C'est la mémoire courte du projet :
> l'historique complet est dans `DECISIONS.md` et `ROADMAP.md`.

Dernière mise à jour : 2026-12-25 (Claude, D44)

## En une phrase
L'app est en ligne (https://target-42.vercel.app) dans sa version de début décembre. **La phase 4 est codée et testée** (forme réelle, alertes, Données, Réglages, coach IA, analyse de séance) sur la branche `claude/project-thread-gvst4m` : il manque **un script SQL sur la base en ligne**, puis la fusion dans `main`.

## État
| Sujet | État |
|---|---|
| Version en ligne (`main`) | ✅ 5 onglets, synchro tous les jours à 05:00 UTC, score de forme encore « démo » |
| Phase 4 (branche) | 🟡 testée en local (Supabase local, 390 et 1280 px, faux Gemini) ; jamais testée avec le vrai Gemini |
| Migrations à appliquer | 🟡 `20261210170000_science_coach.sql` puis `20261225220000_coach_plan.sql` (script unique : `supabase/mise-en-ligne-phase-4.sql`) |
| Données | 5 sorties Strava de décembre (8, 14, 19, 23, 25) ajoutées au fichier ; en base après la fusion et une synchro |
| Montre Garmin | chargeur reçu le 25/12 ; la synchro relit 14 jours et reprend seule |
| Clé Gemini | ❓ à vérifier dans Vercel (`GOOGLE_GENERATIVE_AI_API_KEY`) |

## Prochaine action
1. Roméo exécute `supabase/mise-en-ligne-phase-4.sql` dans Supabase (SQL Editor). **Ne pas fusionner avant** : le nouveau code lit des colonnes qui n'existent pas encore.
2. Fusionner la branche dans `main`, vérifier le déploiement, lancer « Synchroniser ».
3. Clé Gemini, première conversation avec le coach, installation sur l'iPhone (P3-M4).
4. Remettre la montre en service, y compris la nuit (VFC, sommeil).

## Points ouverts
- **Copie du Mac** (« Application marathon ») : les corrections d'écran du 15/12 qui n'y étaient pas commitées sont reprises dans cette branche. Ne pas les recommiter depuis le Mac.
- **Course objectif** : l'app vise le 18/04/2027 ; dans une discussion précédente, Annecy était donné aux 24 et 25/04/2027 et Roméo n'a pas de dossard (liste d'attente). Genève (09/05/2027) avait été suggéré, sans réponse. Changer de course décale le plan.
- **Plan trop haut** : ~15 km/semaine depuis le 7 décembre, contre 52 km prévus en S14 avec 25 km de sortie longue. À recaler.
- P3-M5 (accès tuteur en lecture seule) et rappel du questionnaire : pas commencés.
- Ressenti du 10 km du 20/11 à remplir, et 10 km à ajouter en échéance passée.

## Comment on travaille (D34)
- **QG = atelier principal** : réfléchit, décide **et code** directement dans le repo (session cloud), puis pousse sur `main` → déploiement Vercel automatique.
- **Claude Code sur le Mac** : n'est plus nécessaire pour les données (D39). La base locale est un bac à sable (tests, développement). Commandes : `/reprendre` au début, `/cloture` à la fin.
