# STATUS — où en est Target 42

> **À lire en premier par toute nouvelle session** (QG ou Claude Code), juste après CLAUDE.md.
> **À mettre à jour à la fin de chaque session** (commande `/cloture`). C'est la mémoire courte du projet :
> l'historique complet est dans `DECISIONS.md` et `ROADMAP.md`.

Dernière mise à jour : 2026-12-04 (Claude Code, P3-M2)

## En une phrase
**L'app est en ligne** : https://target-42.vercel.app (connexion e-mail + mot de passe, vraies données, D38). Prochaines étapes : l'installer sur l'iPhone et s'en servir chaque jour (P3-M4), synchro automatique en ligne (P3-M3), puis le **coach IA en chat** (objectif final).

## État
| Sujet | État |
|---|---|
| App (5 onglets, détail, journal, questionnaire, saisies) | ✅ en ligne (https://target-42.vercel.app) et en local (lanceur Bureau) |
| Données | ✅ copiées dans le cloud le 04/12 (12 tables, mêmes nombres de lignes). ⚠️ Aucune sortie après le 15/11 dans la base locale ni en ligne : synchro et import téléphone pas encore relancés (voir plus bas) |
| Montre Garmin | ⚠️ **en panne (chargeur cassé)** depuis ~26/11 : les sorties sont sur Strava uniquement (D36) |
| PWA (installable sur l'écran d'accueil) | ✅ manifeste + icônes (D35), servis en ligne ; reste l'installation sur l'iPhone (P3-M4) |
| En ligne (Supabase cloud + Vercel) | ✅ P3-M2 : déploiement à chaque push sur `main` ; **le cloud fait foi** (D38) ; synchro encore sur le Mac + `npm run cloud:copy` jusqu'à P3-M3 |
| Coach IA (chat) | ❌ phase 4 (D37) |

## Prochaine action
1. **Roméo** : les actions de la section suivante (surtout : remettre les données à jour, puis installer l'app sur l'iPhone).
2. **Ensuite** : P3-M3 (synchro automatique en ligne, QG) — elle supprimera l'étape « Mac + cloud:copy ».

## En attente de Roméo
- [ ] Remplacer le texte des instructions du projet Claude « QG-APP Marathon » (voir D34) et la description (Strava → Garmin, D13).
- [ ] **Supabase → projet target-42 → Authentication** : désactiver « Allow new users to sign up » ; URL Configuration → Site URL = `https://target-42.vercel.app`.
- [ ] Remettre les données à jour : quitter le serveur local déjà ouvert, double-clic sur **Target 42** (synchro Garmin + import téléphone, D35), vérifier que le **10 km du 20/11** (39'57) apparaît en local, puis `npm run cloud:copy` pour l'envoyer en ligne.
- [ ] **Sur l'iPhone** (P3-M4) : Safari → https://target-42.vercel.app → se connecter → Partager → « Sur l'écran d'accueil ». Désormais, journal et questionnaire **en ligne uniquement** (D38).
- [ ] Remplir le **ressenti du 10 km** (Séances → le 10 km → « Ajouter mon ressenti ») et l'ajouter en échéance passée (Échéances → Ajouter), **en ligne**.
- [ ] Commander le chargeur Garmin. En attendant : après chaque sortie, demander au QG « importe mes sorties Strava » (D36) ; jusqu'à P3-M3, l'import se fait sur le Mac puis `npm run cloud:copy`.

## Comment on travaille (D34)
- **QG = atelier principal** : réfléchit, décide **et code** directement dans le repo (session cloud), puis pousse sur `main`.
- **Claude Code sur le Mac** (app Claude → Code, ou terminal) : seulement ce qui a besoin du Mac tant que la synchro en ligne (P3-M3) n'existe pas (base locale, synchro Garmin, `cloud:copy`). Commandes : `/reprendre` au début, `/cloture` à la fin.
- Après la mise en ligne, presque tout se fait depuis le QG ou une session cloud ; le Mac n'est plus nécessaire.
