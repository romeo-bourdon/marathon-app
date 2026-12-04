# STATUS — où en est Target 42

> **À lire en premier par toute nouvelle session** (QG ou Claude Code), juste après CLAUDE.md.
> **À mettre à jour à la fin de chaque session** (commande `/cloture`). C'est la mémoire courte du projet :
> l'historique complet est dans `DECISIONS.md` et `ROADMAP.md`.

Dernière mise à jour : 2026-12-04 (QG)

## En une phrase
Phases 1 et 2 finies (app complète en local sur le Mac, design v2.2, vraies données) ; **priorité : mettre l'app en ligne et sur le téléphone** pour remplir les questionnaires au quotidien, puis le **coach IA en chat** (objectif final).

## État
| Sujet | État |
|---|---|
| App (5 onglets, détail, journal, questionnaire, saisies) | ✅ en local (`npm run app` / lanceur Bureau) |
| Données | ✅ Garmin jusqu'au 25/11 ; sorties téléphone importées depuis Strava (49, D32, D36) |
| Montre Garmin | ⚠️ **en panne (chargeur cassé)** depuis ~26/11 : les sorties sont sur Strava uniquement (D36) |
| PWA (installable sur l'écran d'accueil) | ✅ manifeste + icônes (D35) ; reste la mise en ligne |
| En ligne (Supabase cloud + Vercel) | 🟡 comptes et projets créés (P3-M1 ✅) ; mise en ligne **P3-M2** à faire |
| Coach IA (chat) | ❌ phase 4 (D37) |

## Prochaine action
1. **Roméo** : les actions de la section suivante.
2. **Ensuite** : P3-M2 (mise en ligne, Claude Code sur le Mac, ref Supabase et projet Vercel dans `docs/missions/phase-3.md`).

## En attente de Roméo
- [ ] Remplacer le texte des instructions du projet Claude « QG-APP Marathon » (voir D34) et la description (Strava → Garmin, D13).
- [ ] Double-clic sur **Target 42** (Bureau) : la synchro Garmin et l'import des sorties téléphone se font au démarrage (D35). Vérifier que le **10 km du 20/11** (39'57) apparaît dans Séances.
- [ ] Remplir le **ressenti du 10 km** (Séances → le 10 km → « Ajouter mon ressenti ») et l'ajouter en échéance passée (Échéances → Ajouter).
- [ ] Commander le chargeur Garmin. En attendant : après chaque sortie, demander au QG « importe mes sorties Strava » (D36).

## Comment on travaille (D34)
- **QG = atelier principal** : réfléchit, décide **et code** directement dans le repo (session cloud), puis pousse sur `main`.
- **Claude Code sur le Mac** (app Claude → Code, ou terminal) : seulement ce qui a besoin du Mac tant que l'app n'est pas en ligne (base locale, clé Garmin, Docker). Commandes : `/reprendre` au début, `/cloture` à la fin.
- Après la mise en ligne, presque tout se fait depuis le QG ou une session cloud ; le Mac n'est plus nécessaire.
