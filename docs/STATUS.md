# STATUS — où en est Target 42

> **À lire en premier par toute nouvelle session** (QG ou Claude Code), juste après CLAUDE.md.
> **À mettre à jour à la fin de chaque session** (commande `/cloture`). C'est la mémoire courte du projet :
> l'historique complet est dans `DECISIONS.md` et `ROADMAP.md`.

Dernière mise à jour : 2026-12-10 (QG)

> **10/12** : moteur scientifique sur `main` (`src/engine/science/`, D42). Écrans Données, Réglages, Coach et migration sur la branche **`p4-science-ui`** (D43), **pas encore fusionnée** : il faut d'abord appliquer la migration en ligne. Jusqu'au 21/12 : code par Antigravity, journal dans `NOTES.md`.

## En une phrase
**L'app est en ligne et se synchronise seule** : https://target-42.vercel.app (D38, D39). Le Mac n'est plus nécessaire. Prochaines étapes : l'installer sur l'iPhone et s'en servir chaque jour (P3-M4), accès tuteur (P3-M5), puis le **coach IA en chat** (objectif final).

## État
| Sujet | État |
|---|---|
| App (5 onglets, détail, journal, questionnaire, saisies) | ✅ en ligne (https://target-42.vercel.app) |
| Données | ✅ cloud à jour au 07/12 (10 km du 20/11 et sorties téléphone des 29/11, 02/12, 03/12 vérifiés). Km S8 43,0 · S9 20,7 · S10 25,7 · S11 19,6 |
| Synchro en ligne (P3-M3) | ✅ tous les jours à 05:00 UTC + bouton « Synchroniser » sur Aujourd'hui (D39) ; `npm run cloud:copy` à ne plus lancer |
| Supabase cloud | ✅ inscriptions fermées, Site URL = target-42.vercel.app |
| Montre Garmin | ⚠️ **en panne (chargeur cassé)** depuis ~26/11 : sorties sur Strava uniquement (D36) |
| PWA | ✅ servie en ligne ; reste l'installation sur l'iPhone (P3-M4) |
| Build local | ⚠️ `npm run build` échoue sur le Mac (Google Fonts injoignable par next/font, même sur `main` avant P3-M3) ; le build Vercel passe |
| Coach IA (chat) | 🟡 phase 4 : `SCIENCE.md` écrit (D41), modèle choisi Gemini Flash gratuit (D40) |

## Prochaine action
1. **Roméo** : la section suivante (surtout l'installation sur l'iPhone).
2. **Ensuite** : P3-M5 (accès tuteur, QG) ; à étudier : rappel du questionnaire du matin ; build local sans Google Fonts (polices auto-hébergées ?).

## En attente de Roméo
- [ ] **Sur l'iPhone** (P3-M4) : Safari → https://target-42.vercel.app → se connecter → Partager → « Sur l'écran d'accueil ». Journal et questionnaire **en ligne uniquement** (D38).
- [ ] Remplir le **ressenti du 10 km du 20/11** (Séances → le 10 km → « Ajouter mon ressenti ») et l'ajouter en échéance passée (Échéances → Ajouter).
- [ ] Remplacer le texte des instructions du projet Claude « QG-APP Marathon » (voir D34) et la description (Strava → Garmin, D13).
- [ ] Créer une clé **Gemini** gratuite (aistudio.google.com → Get API key) et la coller dans Vercel → Settings → Environment Variables (`GOOGLE_GENERATIVE_AI_API_KEY`) — jamais dans un chat (D40).
- [ ] Trancher les décisions ouvertes de `SCIENCE.md` (O1 échelle de douleur, O7 FCmax mesurée ?, O8 case « signes d'alerte ») avec le QG.
- [ ] Commander le chargeur Garmin. En attendant : après chaque sortie, demander au QG « importe mes sorties Strava » (D36) ; le QG pousse le fichier, puis bouton « Synchroniser » (ou synchro du lendemain).
- [ ] Fermer les onglets de terminal des sessions précédentes (dont « Compte en ligne », ancien mot de passe invalide).

## Comment on travaille (D34)
- **QG = atelier principal** : réfléchit, décide **et code** directement dans le repo (session cloud), puis pousse sur `main` → déploiement Vercel automatique.
- **Claude Code sur le Mac** : n'est plus nécessaire pour les données (D39). La base locale est un bac à sable (tests, développement). Commandes : `/reprendre` au début, `/cloture` à la fin.
