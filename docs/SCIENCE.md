# SCIENCE — bases scientifiques du moteur (src/engine/)

> Source de vérité des formules, paramètres, niveaux de preuve et alertes (D41). Issu d'une recherche approfondie du QG le 2026-12-09 (4 volets, sources citées en lien).
> Étiquettes : **[Publié]** preuve publiée · **[Convention]** usage de praticien · **[Conception]** choix du projet · **[À vérifier]** à confirmer sur la source primaire avant de figer une constante.
> Les « Décisions ouvertes » en fin de fichier doivent être tranchées (DECISIONS.md) avant de coder la fonction concernée.

---


Pour Target 42, le socle scientifique tient en une hiérarchie simple. La **charge de séance doit reposer sur la session-RPE de Foster** (RPE × durée). C'est la seule métrique disponible pour 100 % des séances, et c'est décisif ici : la montre est en panne depuis fin novembre, les sorties au téléphone n'ont pas de FC et le football doit compter dans la charge. Elle corrèle de **r = 0,75 à 0,90** avec les méthodes fondées sur la FC ([Halson 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4213373)). Le **TRIMP de Banister, intégré seconde par seconde**, sert de contrôle objectif quand la FC existe. CTL, ATL et TSB sont des courbes descriptives, avec un lissage `α = 1 − e^(−1/τ)` (τ = 42 et 7 jours). L'ACWR, la monotonie et le strain ne déclenchent aucune alerte. Le score de forme mesure un **écart à la norme personnelle** (seuil ± 0,5 écart-type, issu d'essais randomisés). Il s'appuie d'abord sur le questionnaire, car la VFC Garmin ne couvre qu'environ un tiers des nuits. La prédiction marathon s'affiche comme une **fenêtre**, pas comme un chiffre. Pour les données de décembre 2026, elle va d'environ **3:04 (VDOT, optimiste)** à environ **3:33 ± 4 min (Tanda, si le volume moyen atteint 45 km/sem)**. Les zones et le découplage sont des conventions à présenter comme telles. Enfin, la **douleur d'Achille du lendemain matin** prime sur tous les ratios de charge. La plupart des seuils restent des conventions de praticien ou des choix de conception. L'app peut dire « tu es hors de ta normale ». Elle ne peut dire ni « risque de blessure », ni « surentraînement », ni « tu courras en X ». Trois décisions bloquent le codage : l'échelle de douleur (1–5 contre 0–10), la manière de reconstituer la charge de l'historique sans RPE, et la définition exacte de la VFC Garmin.

Légende des niveaux de preuve utilisée partout : **[Publié]** = étude à comité de lecture ou recommandation institutionnelle ; **[Convention]** = pratique de coach ou d'éditeur (TrainingPeaks, Friel, Daniels) sans validation propre ; **[Conception]** = choix d'ingénierie proposé pour Target 42 ; **[À vérifier]** = valeur reprise d'une source secondaire, non contrôlée sur l'original.

> **Mise à jour D42 (10/12/2026)** : FC max = **190** (mesurée) ; douleur sur **0–10** (seuils : matin ≥ 6 rouge, ≥ 4 ou habituel + 2 orange ; après séance > 5 attention, ≥ 7 fort) ; 3 cases « signes d'alerte » + ressenti libre au journal ; O2–O5 tranchés. Les exemples chiffrés plus bas gardent FC max 185 (calculs d'origine). Toutes les constantes vivent dans `src/engine/science/params.ts`.

## Les données réelles de Roméo imposent la sRPE comme socle

Avant les formules, il faut regarder ce que les données permettent vraiment. Les faits suivants viennent du dépôt, pas des notes de recherche :

- **Montre en panne depuis environ le 26/11/2026** (D36). Les sorties récentes et les 47 sorties téléphone rattrapées sont des **résumés sans FC ni GPS** (D32).
- La **VFC** (`wellness.hrv_ms` = `lastNightAvg` Garmin) compte **56 nuits entre le 17/05 et le 14/11/2026**, soit environ 31 % des nuits. Le sommeil est « très peu enregistré » (`docs/GARMIN.md`).
- La RPE de séance n'est saisie que depuis le journal (P2-M6). Avant, seule la RPE de la montre existe parfois (`directWorkoutRpe`, déjà convertie par `garminRpeTo10`).
- Les activités hors course (foot, vélo) doivent compter dans la charge en phase 3 (D31).
- La cadence FIT est stockée **pour un seul pied** (D22).
- Les fonctionnalités sont gelées avant le départ à l'EPFL, le 16/02/2027 (ROADMAP).

Conséquence directe : toute métrique fondée sur la FC ou la VFC sera souvent absente. L'architecture doit donc fonctionner d'abord avec les saisies subjectives, et n'utiliser les capteurs qu'en complément. Ce choix est aussi le mieux soutenu par la littérature. Dans la revue de Saw et al., quand mesures subjectives et objectives divergeaient, **85 % des études favorisaient le subjectif**, et les deux types de mesures étaient en général non corrélés ([Saw et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4789708)).

Le questionnaire du matin (`daily_checkin`) a une orientation mixte, d'après `src/app/journal/fields.tsx` :

| Item | 1 | 5 |
|---|---|---|
| Fatigue | Reposé | Épuisé |
| Sommeil ressenti | Très mauvais | Excellent |
| Douleur Achille | Aucune | Forte |
| Motivation | Faible | Très forte |

Le moteur doit donc **inverser la fatigue** (`6 − fatigue`) et traiter la douleur à part.

## 1. Charge de séance : sRPE principale, TRIMP intégré en contrôle

### Session-RPE (métrique principale)

```
sRPE_load [UA] = RPE [0–10, CR-10 de Foster] × durée [min]
```

La méthode vient de Foster et al. ([J Strength Cond Res 2001](https://pubmed.ncbi.nlm.nih.gov/11708692/)). L'échelle de référence est la CR-10 modifiée, avec des ancres verbales : 1 « très, très facile », 4 « un peu difficile », 7 « très difficile », 10 « maximal » ([Haddad et al. 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00612/full)).

L'écran de saisie actuel n'affiche que « Très facile » et « Maximal ». Il faut **ajouter les ancres CR-10 traduites** :

| RPE | Libellé |
|---|---|
| 0 | repos |
| 1 | très très facile |
| 2 | facile |
| 3 | modéré |
| 4 | un peu difficile |
| 5 | difficile |
| 7 | très difficile |
| 10 | maximal |

Les crans 6, 8 et 9 n'ont pas de libellé dans l'échelle.

**Fiche sRPE**

| Rubrique | Contenu |
|---|---|
| **Entrées** | `journal_entry.rpe`, sinon `activity.device_rpe` converti ; durée de séance. |
| **Paramètres** | **Durée totale (`elapsed_time_s`), échauffement et retour au calme compris** : c'est la définition « durée de séance » [Conception, à inscrire dans DECISIONS]. Saisie acceptée de 15 min à 24 h après la séance, horodatée ; marquée « tardive » au-delà de 24 h. Le délai de 30 min attribué à Foster n'a pas été vérifié sur l'original. |
| **Exemples** | Exemple publié : 87 min × RPE 4 = **348 UA** ([Haddad 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00612/full)). Pour Roméo : footing de 60 min à RPE 3 = **180 UA** ; football de 90 min à RPE 5 = 450 UA. |
| **Niveau de preuve** | [Publié]. Corrélation de 0,75 à 0,90 avec les scores par zones de FC ; r = 0,84 chez des athlètes d'endurance ([Halson 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4213373)). La fiabilité de ICC 0,95 a été mesurée en musculation, pas en course ([Haddad 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00612/full)). |
| **Limites** | Subjective. Dépend d'une saisie régulière. Aucune donnée de validité spécifique à la course n'a été trouvée. |
| **Manquants** | Voir la chaîne de repli plus bas. Ne jamais mettre 0 pour une séance faite sans RPE. |
| **Afficher** | La charge en UA et sa source (`load_source`). |
| **Ne pas affirmer** | Une équivalence avec le TSS ou le TRIMP. **Ne jamais additionner UA et TRIMP.** |

### TRIMP de Banister intégré (métrique secondaire de contrôle)

```
x_i   = clamp((HR_i − HRrest) / (HRmax − HRrest), 0, 1)
TRIMP = Σ_i Δt_i[min] · x_i · a · e^(b · x_i)      a = 0,64 ; b = 1,92 (homme)
```

Les constantes 0,64/1,92 (homme) et 0,86/1,67 (femme) sont reprises par une source de praticien ([KS Endurance](https://ksendurancetrainingenglish.substack.com/p/training-load-an-individualized-approach)). Le TRIMP est l'entrée du modèle impulsion-réponse de Morton et Banister ([arXiv 2503.14841](https://arxiv.org/pdf/2503.14841)). **[À vérifier]** sur Banister 1991 et Morton 1990 avant de figer les constantes.

Il faut **intégrer par échantillon et non sur la FC moyenne**. La fonction x·e^(1,92x) est convexe, donc par l'inégalité de Jensen la FC moyenne sous-estime la charge des séances variables. C'est une conséquence mathématique : aucune étude ne la chiffre en course à pied.

**Fiche TRIMP**

| Rubrique | Contenu |
|---|---|
| **Entrées** | `activity_stream.hr[]` et `time_s[]` ; FCmax = 185 (`reference.ts`) ; FC de repos. |
| **Paramètres** | `a`, `b` en constantes nommées. FC de repos = moyenne glissante sur 7 jours de `wellness.resting_hr`, sinon valeur fixe dans `reference.ts` [Conception]. |
| **Hygiène des données** [Conception] | Rejeter les échantillons hors 30–230 bpm. Interpoler linéairement les trous de moins de 10 s ; au-delà, ne pas compter le segment. Si la FC couvre moins de 80 % de la durée, renvoyer `null` avec une raison. |
| **Exemple 1** (calcul de l'auteur, FC de repos supposée à 50) | 60 min à 145 bpm : x = 0,704, donc **TRIMP ≈ 104**. Avec une FC de repos de 45 ou 55 bpm : 108 ou 100, soit environ ±4 % pour ±5 bpm. |
| **Exemple 2** (calcul de l'auteur, FC fictives) | Séance de 64 min : 20 min d'échauffement à 140 bpm, puis 10 × (85 s à 178 + 90 s à 150), puis 15 min à 138. Par échantillon : **135** ; sur la FC moyenne (150 bpm) : **127**, soit −6 %. |
| **Niveau de preuve** | [Publié] pour le principe. Validité contre la sRPE de r = 0,50 à 0,77 pour Banister ; Edwards 0,54–0,78 ; Lucia 0,61–0,85 ([Haddad 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00612/full)). Données venant surtout du football et du cyclisme. |
| **Limites** | Sensible à la FC de repos, à la dérive cardiaque et aux décrochages du capteur optique en fractionné. |
| **Afficher** | Une valeur par séance, à côté de la sRPE. Le ratio TRIMP/sRPE en tendance (descriptif). |
| **Ne pas affirmer** | Qu'un TRIMP élevé est « trop ». Seuils de praticien comme la « limit load » de 125 TRIMP/jour : non validés et contestés ([KS Endurance](https://ksendurancetrainingenglish.substack.com/p/training-load-an-individualized-approach)). |

**Edwards** (5 zones de %FCmax pondérées de 1 à 5) et **Lucia** (3 zones bornées par des seuils ventilatoires ou lactiques) sont plus grossiers ([Halson 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4213373)). Lucia est inutilisable sans test en laboratoire. On ne les implémente pas.

### rTSS et hrTSS : un repli, pas une cible de compatibilité

Le rTSS et le hrTSS sont des **conventions propriétaires de TrainingPeaks**.

- Le rTSS exige une allure seuil et une allure normalisée en pente (NGP). TrainingPeaks ne publie pas l'équation ([TrainingPeaks, rTSS](https://www.trainingpeaks.com/learn/articles/running-training-stress-score-rtss-explained/)).
- Le hrTSS repose sur une table de temps par zone non publiée, et ne sert que faute de mieux. TrainingPeaks le dit lui-même moins précis sur les efforts variables ([TrainingPeaks Help](https://help.trainingpeaks.com/hc/en-us/articles/204071944)).
- Aucune validation à comité de lecture n'a été trouvée pour l'un ou l'autre.

La transposition du TSS de Coggan s'écrit [Convention, transposition non officielle] :

```
IF   = v_séance / v_seuil             (vitesses en m/s, jamais des allures)
rTSS = durée[h] × IF² × 100            (1 h à l'allure seuil = 100)
```

L'allure seuil par défaut est **4:07/km** (247 s/km), avec une plage de 4:05 à 4:10. Elle vient de l'allure T du VDOT 52 et de Riegel résolu sur 60 min (calcul des notes). Exemple (calcul de l'auteur) : 60 min à 5:00/km donnent IF = 247/300 = 0,823, donc **rTSS ≈ 68**.

Si l'on veut une charge FC « à l'échelle TSS », il vaut mieux **normaliser le TRIMP** : `TRIMP_séance / TRIMP(1 h à LTHR) × 100` [Conception]. Avec une LTHR hypothétique de 166 bpm, une heure à LTHR vaut 171,8 TRIMP. Les 60 min à 145 bpm valent alors environ 61 (calcul de l'auteur).

Recommandation : ne pas chercher à reproduire TrainingPeaks. Le rTSS approché sert seulement de base d'imputation pour les sorties téléphone, qui ont distance et durée mais ni FC ni RPE.

### Chaîne de repli pour la charge quotidienne [Conception]

La charge qui alimente le PMC est une **seule série en UA sRPE**, construite dans cet ordre :

1. sRPE saisie.
2. Sinon, sRPE imputée par une régression personnelle TRIMP → sRPE, ajustée sur les séances qui ont les deux (environ 20 séances appariées minimum).
3. Sinon, une régression rTSS → sRPE.
4. Sinon, la durée × une RPE par défaut selon le type de séance prévu.

On stocke toujours `load_source: 'srpe' | 'trimp_imputed' | 'pace_imputed' | 'default'` et on l'affiche. Aucune étude n'a été trouvée sur ce type d'imputation chez un même coureur : c'est une proposition d'ingénierie, pas une méthode validée.

**Point bloquant.** L'historique depuis le 04/04/2026 (D17) n'a presque pas de RPE. Les premières régressions seront donc pauvres. Il faut décider si le PMC démarre au début du journal ou s'il accepte une période largement imputée et signalée comme telle.

## 2. Forme-fatigue : deux moyennes exponentielles descriptives, et l'ACWR sans zones

### CTL, ATL, TSB

Le modèle de Banister s'écrit `p(t) = k1·g(t) − k2·h(t)`. Ses deux composantes décroissent avec des constantes de temps « souvent estimées à 42 jours pour la forme et 7 jours pour la fatigue » ([arXiv 2503.14841](https://arxiv.org/pdf/2503.14841)). TrainingPeaks en tire CTL et ATL avec un pas de 1/τ ([TrainingPeaks Help](https://help.trainingpeaks.com/hc/en-us/articles/204071884)). GoldenCheetah utilise exp(−1/τ), dont 1/τ est l'approximation d'ordre 1 ([GoldenCheetah](https://groups.google.com/g/golden-cheetah-users/c/tlfIMDcJab4)). L'EWMA de Williams utilise 2/(N+1) ([Williams 2017](https://pubmed.ncbi.nlm.nih.gov/27650255/)).

Ces trois lissages **ne sont pas équivalents** (calcul de l'auteur) :

| Convention | α pour N = 42 | α pour N = 7 | τ effectif |
|---|---|---|---|
| Banister / GoldenCheetah : 1 − e^(−1/τ) | **0,02353** | **0,1331** | = τ |
| TrainingPeaks : 1/N | 0,02381 | 0,1429 | ≈ N |
| Williams : 2/(N+1) | 0,04651 | 0,25 | ≈ (N−1)/2 |

Le piège est la dernière ligne : avec 2/(N+1), un « N = 42 » correspond à une constante de temps d'environ 21 jours seulement.

```
pour chaque jour d du calendrier continu (jour sans séance = 0) :
  load_d = Σ charges (UA) des séances du jour d
  CTL_d  = CTL_{d−1} + αC · (load_d − CTL_{d−1})     αC = 1 − e^(−1/42)
  ATL_d  = ATL_{d−1} + αA · (load_d − ATL_{d−1})     αA = 1 − e^(−1/7)
  TSB_d  = CTL_{d−1} − ATL_{d−1}                      (forme du matin, avant la séance)
```

La TSB calculée avec les valeurs de la veille suit l'usage TrainingPeaks d'après les notes. Ce point n'a pas été vérifié sur la documentation : c'est un choix de convention à écrire dans DECISIONS.

**Fiche CTL / ATL / TSB**

| Rubrique | Contenu |
|---|---|
| **Entrées** | La série quotidienne de charge en UA. |
| **Défauts** | τ = 42 et 7 ; α = 1 − e^(−1/τ) [Conception, fidèle à Banister]. |
| **Initialisation** | La convergence demande environ 3τ, soit environ 4 mois. Comme l'historique commence le 04/04/2026, partir de CTL₀ = ATL₀ = 0 à cette date suffit pour converger avant décembre, **à condition que la charge historique soit imputée**. Sinon : badge « en calibration » tant qu'il y a moins de 42 jours de charge. |
| **Manquants** | Repos réel = 0. Séance faite sans charge calculable = manquant, imputé par la chaîne de repli, jamais 0. L'indice REDI de Moussa et al., qui donne un poids nul aux jours manquants, est une alternative robuste en simulation (erreur de 0,65 à 2,13 % avec 5 % de manquants), mais il n'est pas validé contre les blessures ([Moussa et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6863659)). |
| **Niveau de preuve** | [Publié] pour le modèle. [Convention] pour τ = 42/7 et pour toute lecture de la TSB. |
| **Afficher** | Trois courbes, libellées « charge moyenne ~6 semaines », « charge récente ~1 semaine » et « fraîcheur (TSB) ». |
| **Ne pas affirmer** | Des zones de TSB « idéales » : les seuils de praticien (+5 à +25 le jour de course) n'ont pas été trouvés en source primaire. Aucune prédiction de performance avec p(t) : k1 et k2 ne sont pas identifiables avec un seul athlète et peu de courses. |

### ACWR

L'ACWR (charge aiguë sur 7 jours divisée par la charge chronique sur 28 jours) et sa « zone idéale » de 0,8 à 1,3 ne tiennent pas pour un coureur seul :

- Le ratio est **mathématiquement couplé**, car l'aigu entre aussi dans le chronique ([Lolli et al., BJSM](https://bjsm.bmj.com/content/53/15/921.abstract)).
- Ses fenêtres sont arbitraires : 336 combinaisons ont été testées ailleurs, une forme de surapprentissage. Il n'a pas de cadre causal, et il « prédit la charge à venir » plutôt que la blessure ([Impellizzeri et al. 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7534938)).
- Chez **5 205 coureurs Garmin**, un ACWR élevé était même associé à un risque de blessure **plus faible** (HR 0,75 ; IC 0,59–0,96), un résultat que les auteurs ne présentent pas comme protecteur ([Garmin-RUNSAFE 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110)).
- La littérature reste divisée : un éditorial défend encore le ratio ([Zouhal et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8138569/)), et une méta-analyse surtout centrée sur les sports collectifs appelle à la prudence ([Qin et al. 2025](https://pubmed.ncbi.nlm.nih.gov/41029871/)).

**Recommandation** : pas d'ACWR en V1. S'il est affiché dans un onglet avancé : ATL/CTL du même PMC (même lissage), courbe continue, **sans zones de couleur et sans le mot « blessure »**.

### Monotonie et strain de Foster

```
dailyLoads = 7 dernières charges quotidiennes en UA (repos = 0)
monotony   = mean(dailyLoads) / sd(dailyLoads)     sd = 0 → null (jamais Infinity)
strain     = sum(dailyLoads) × monotony
```

Les définitions viennent de [Haddad 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00612/full) ; l'article fondateur est Foster 1998 ([SPONET](https://www.sponet.de/sponet/Record/4001707)). Foster ne précise pas s'il faut l'écart-type de population ou d'échantillon : on retient **l'écart-type de population** et on le documente [Conception].

Exemple (calcul de l'auteur, semaine type en UA : [0, 180, 330, 150, 0, 160, 420]) : monotonie **1,23** (population) ou 1,14 (échantillon), strain **1 520**.

Le seuil de 2,0 souvent cité n'a pas été vérifié sur l'original. Le seuil de strain dépend de l'échelle utilisée. On affiche donc ces deux valeurs en indicateurs secondaires, comparés aux percentiles personnels, **sans alerte**. Leur seul usage utile ici est de repérer des semaines « tout au même niveau », c'est-à-dire des footings trop rapides, ce qui est justement le point faible de Roméo.

## 3. Score de forme : un écart à sa propre normale, questionnaire d'abord

### Ce que disent les essais

Le consensus de méthode sur la VFC est stable :

- utiliser **ln rMSSD**, raisonner sur une **moyenne glissante de 7 jours** qui compte **au moins 3 mesures valides**, et la comparer à une bande de **référence ± 0,5 × écart-type** ([AIS 2023](https://www.ais.gov.au/__data/assets/pdf_file/0013/1130260/HRV-BPG_FINAL.pdf) ; [Plews et al. 2014](https://lida.sport-iat.de/ta/Record/4033163?lng=en)) ;
- le bruit est fort : le CV de ln rMSSD est d'environ 12 %, et un seul battement ectopique peut modifier les indices jusqu'à 50 % ([Buchheit 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188)).

Les essais randomisés d'entraînement guidé par la VFC donnent des gains au moins égaux à ceux d'un plan fixe, avec moins de séances intenses :

- Vesterinen : 13,2 séances intenses contre 17,7 ([Vesterinen et al. 2016](https://jyx.jyu.fi/bitstream/handle/123456789/50625/vesterinenetalindividualendurancemsse.pdf?sequence=1)) ;
- Javaloyes, chez des cyclistes ([Javaloyes et al. 2019](https://www.alancouzens.com/blog/Training_prescription_guided_by_HRV_in_cycling.pdf)) ;
- Nuuttila, avec une VFC **nocturne** au poignet proche du cas Garmin. Amélioration sur 10 km de −6,2 % (guidé) contre −2,9 % (plan fixe) ([Nuuttila et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9473708)).

Mais les échantillons sont petits, et les différences entre groupes sont souvent non significatives.

Deux résultats limitent ce qu'on peut faire dire au score :

1. La VFC de repos **augmente aussi en surcharge fonctionnelle** (SMD 0,26) : elle ne distingue pas l'adaptation de la surcharge ([Bellenger et al. 2016](https://link.springer.com/doi/10.1007/s40279-016-0484-2)).
2. La FC de repos est bruitée : son changement utile (environ −2 %) est plus petit que son bruit, avec un rapport signal/bruit de 0,7 ([Buchheit 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188)). Les revues ne lui trouvent pas de réponse cohérente à la charge ([Saw 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4789708)).

Pour le sommeil, l'association avec les blessures (1,7 fois plus de risque sous 8 h) vient d'adolescents, via une source secondaire ([Sleep Foundation](https://www.sleepfoundation.org/articles/do-student-athletes-need-extra-sleep)). On compare donc la durée à la référence personnelle, sans seuil absolu présenté comme une norme.

Le questionnaire est la composante la mieux soutenue :

- les notes de **sommeil et de fatigue** prédisaient la contre-performance chez des nageurs plusieurs semaines à l'avance ([Hooper 1995](https://coachsci.sdsu.edu/csa/vol13/hooper2.htm)) ;
- une variante à 5 items notés 1–5 a une fiabilité test-retest de ICC 0,87 ([Hills & Rogerson 2018](https://core.ac.uk/download/430162031.pdf)).

### Algorithme recommandé

Toutes les constantes sont des paramètres.

```
Pré-traitement
  lnHRV_d   = ln(hrv_ms_d)                   nuits valides seulement
  wellbeing = mean(z(6 − fatigue), z(sleep_quality), z(motivation))
  pain      = à part (garde-fou), jamais moyennée
  RPE       = hors score (c'est une charge, pas un état)

Références (fenêtre glissante, jour courant exclu)
  VFC     : moyenne et sd des lnHRV quotidiens sur 60 j, valide si ≥ 14 nuits ;
            sinon 28 j avec ≥ 14 nuits ; sinon composante absente
  FC repos, sommeil, items : 28 j, valide si ≥ 10 valeurs
  Planchers de sd : lnRMSSD 0,05 ; FC 1,5 bpm ; sommeil 0,5 h ; Likert 0,5

Valeur du jour
  VFC     = moyenne lnHRV sur 7 j si ≥ 3 nuits, sinon absente
  FC repos = moyenne sur 3 j si ≥ 2 valeurs
  sommeil = durée de la nuit précédente (sleep_s / 3600)

z_i = sens_i · (valeur − moy_réf) / max(sd_réf, plancher_i),  borné à [−3, +3]
      sens = −1 pour la FC de repos ; z_VFC = min(z, +0,5)
      drapeau informatif si z_VFC > +1,5

Agrégation (composantes présentes seulement)
  poids : bien-être 0,40 ; VFC 0,30 ; sommeil 0,15 ; FC repos 0,15
  couverture = Σ poids présents
  si couverture < 0,40, ou si bien-être ET VFC sont absents → « données insuffisantes »
  zc    = Σ w_i z_i / Σ w_i
  score = clamp(round(60 + 20 · zc), 0, 100)

Feu
  vert   : zc ≥ −0,5
  orange : −1,5 ≤ zc < −0,5, OU au moins 2 composantes avec z < −0,5
  rouge  : zc < −1,5
```

Le seuil de −0,5 vient des essais (Vesterinen, Javaloyes, Nuuttila, AIS) **[Publié]**. Les poids, le seuil de −1,5, les planchers, la formule 60 + 20·zc, la règle des deux marqueurs (inspirée de Nuuttila) et le plafond VFC sont **[Conception]**. Les poids suivent le niveau de preuve et le rapport signal/bruit, pas une validation.

Le **garde-fou Achille** plafonne le score ; ses seuils sont détaillés en section 7. Une **règle anti-blocage** complète l'ensemble : après 5 jours orange ou rouge consécutifs sans douleur, l'app affiche « écart prolongé : revoir le contexte » au lieu de recommander l'allègement en boucle. Cette règle tient compte d'un participant de Vesterinen, resté sous sa bande à cause d'un stress professionnel, qui n'a fait que de la basse intensité et n'a pas progressé.

**Exemple** (calcul de l'auteur, situation réaliste montre en panne). Seuls le bien-être (z = −0,4) et la FC de repos (z = −1,0) sont présents, donc la couverture vaut 0,55. On obtient zc = −0,56, soit un **score de 49 et un feu orange**.

**Fiche score de forme**

| Rubrique | Contenu |
|---|---|
| **Entrées** | `daily_checkin` (fatigue, sleep_quality, motivation, pain) ; `wellness.hrv_ms`, `resting_hr`, `sleep_s`. |
| **Manquants** | Pas d'imputation, pas de report de la veille. Avec environ 31 % de nuits VFC, la composante VFC sera souvent absente et le score reposera surtout sur le questionnaire : c'est voulu. |
| **Calibration** | Environ 4 semaines. Afficher « calibration (n/14 nuits VFC, n/10 questionnaires) ». Aucun seuil générique pendant cette phase. |
| **Afficher** | Le score, le feu, la couverture et, pour chaque composante : valeur brute, référence, z et poids. Tout chiffre doit pouvoir être recalculé à la main. |
| **Ne pas affirmer** | Ni « prêt à performer », ni « surentraînement », ni « risque de blessure ». Aucune source ne valide un composite 0–100 contre ces issues. Les bandes du Training Readiness Garmin (1–24, 25–49, 50–74, 75–94, 95–100) sont une boîte noire aux pondérations non publiées ([Garmin](https://www8.garmin.com/manuals/webhelp/GUID-2C274FD2-F0C3-445C-B0AC-700FECCE12E9/EN-US/GUID-C21BE0C8-A08E-4DA1-B6C6-2E0E2DDDB372.html)) : ne pas les imiter. |

## 4. Prédiction marathon : une fenêtre de 3:04 à 3:40 qui se resserre avec le volume

### Les quatre modèles

**Riegel.** `T2 = T1 · (D2/D1)^k`. L'exposant 1,06 ne vient pas des données « open » de Riegel. Ses valeurs ajustées sont **1,077 pour les records masculins** et 1,05 à 1,06 pour les vétérans. Le modèle n'a été validé chez les amateurs que par un sondage informel, et il ne couvre que 3,5 à 129 min pour les hommes ([Riegel 1981](https://nku.edu/~longa/classes/mat375/docs/CrossCountry/riegel.pdf)). Sur 2 303 coureurs récréatifs, il prédit le marathon **au moins 10 min trop vite pour la moitié d'entre eux** : médiane −10:09, P25 −19:47 ([Vickers & Vertosick 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5000509)). Riegel n'a jamais publié de r² ni d'erreur standard ([Keogh et al.](https://www.insight-centre.org/wp-content/uploads/2020/05/Prediction-equations-for-marathon-performance-A-systematic-review-.pdf)).

**VDOT (Daniels et Gilbert)** [Convention, coefficients issus d'implémentations concordantes] :

```
VO2(v)    = −4,60 + 0,182258·v + 0,000104·v²            v en m/min, VO2 en ml·kg⁻¹·min⁻¹
%VO2max(t) = 0,8 + 0,1894393·e^(−0,012778·t) + 0,2989558·e^(−0,1932605·t)    t en min
VDOT      = VO2(D/t) / %VO2max(t)
temps équivalent : bissection sur t telle que VDOT(D2, t) = VDOT_cible
```

Source des coefficients : [intervals.icu](https://forum.intervals.icu/t/script-for-calculating-jack-daniels-vdot/131024.md). Une première version du script avait d'autres coefficients : tester contre la forme corrigée ci-dessus.

**Tanda (2011)** [Publié, petit échantillon] :

```
Pm [s/km]  = 17,1 + 140,0 · e^(−0,0053·K) + 0,55 · P
temps [min] = 42,195 · Pm / 60
K = km/semaine moyens sur les 8 semaines avant la course
P = allure moyenne d'entraînement sur ces 8 semaines (s/km)
```

L'erreur standard est de 5,77 s/km, soit **environ 4 min**. Mais elle vient de 22 coureurs seulement, et elle n'est valable que pour **K ∈ [40,4 ; 110,7]**, **P ∈ [253 ; 331] s/km** et un résultat ∈ [167 ; 216] min ([Tanda 2011](https://www.redalyc.org/pdf/3010/301023457005.pdf)).

**Vickers et Vertosick.** Combiner une course récente et le kilométrage réduit fortement le biais : la part de coureurs prédits 10 min trop vite passe d'au moins 50 % à environ 25 %. Chez les hommes, passer de 30 à 50 miles/semaine est associé à 25:32 de moins ([Vickers & Vertosick 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5000509)). Mais **les coefficients sont dans une annexe non lue** : on ne l'implémente pas en V1.

### Application à Roméo

Calculs de l'auteur, à partir du 10 km en 39:57 :

| Modèle | Entrée | Prédiction | Statut |
|---|---|---|---|
| Riegel k = 1,06 | 10 km en 39:57 | 3:03:46 | optimiste, biais connu |
| Riegel k = 1,07 | idem | 3:06:26 | optimiste |
| Riegel k = 1,08 | idem | 3:09:08 | optimiste |
| Riegel, k personnel 1,084 | 5 km (18:51) et 10 km | 3:10:08 | peu fiable : 7 mois d'écart entre les deux courses |
| VDOT 52,0 | 10 km en 39:57 | **3:04:24** (4:22/km) | optimiste, aucun terme d'endurance |
| Tanda | K = 45, P = 5:20 | **3:33:21** ± 4 min | dans le domaine si K ≥ 40,4 |
| Tanda | K = 50, P = 5:20 | 3:31:19 | scénario visé |
| Tanda | K = 55, P = 5:15 | 3:27:25 | scénario visé |
| Tanda | K = 30, P = 5:20 | 3:39:46 | **hors domaine** |

Le VDOT nécessaire pour 3:30 est d'environ **44,6**, ce qui correspond à un 10 km en 45:37. Roméo est à 52. Son facteur limitant est donc l'endurance spécifique, pas la puissance aérobie.

Avec P = 5:16–5:17/km, Tanda indique que sub-3:30 correspond à environ **50 km/semaine en moyenne sur les 8 semaines du 21/02 au 18/04/2027**. Cette fenêtre commence juste après le départ à l'EPFL : un risque de planning à signaler au QG. Smyth et al. montrent qu'ajouter le découplage FC/allure à une estimation de type vitesse critique ramène l'erreur de 6,45 % à **5,16 %** sur 82 303 marathoniens ([Smyth et al. 2022](https://link.springer.com/article/10.1007/s40279-022-01680-5)). C'est une piste V2, pas V1.

### Fonctions et fenêtre affichée

Fonctions pures : `riegel(t1, d1, d2, k)`, `vdotFromRace(d, t)`, `raceTimeFromVdot(vdot, d)` et `tandaPace(K, P) → {pace, time, inDomain}`.

Comme aucune équation ne domine, la revue de Keogh recommande une **fenêtre** issue de plusieurs modèles : avec r² = 0,80 pour une cible de 4 h, l'erreur est d'environ ±24 min ([Keogh et al.](https://www.insight-centre.org/wp-content/uploads/2020/05/Prediction-equations-for-marathon-performance-A-systematic-review-.pdf)). La fenêtre proposée [Conception] :

- **Borne optimiste** = min(Riegel k = 1,07 ; VDOT).
- **Centre** = Tanda seulement si `inDomain`. Hors domaine, afficher la valeur Tanda grisée « hors domaine de validité » et ne pas afficher de centre.
- **Borne prudente** = centre + 1 erreur standard de Tanda (≈ 4 min), élargie tant que la sortie longue reste sous 30 km.

Recalcul hebdomadaire sur 8 semaines glissantes ; VDOT recalculé à chaque course ou test. K et P se calculent à partir des **résumés** (distance, `moving_time_s`). Ils restent donc disponibles sans FC, sorties téléphone comprises. On exclut la marche, c'est-à-dire les sorties plus lentes que 9:00/km (D28).

Afficher : la fenêtre, l'écart à 3:30 et la tendance. **Ne pas afficher de chiffre unique** ni « tu courras en X ». La formule de Tanda récompense une allure moyenne rapide : l'app ne doit jamais s'en servir pour pousser à accélérer les footings, puisque partir trop vite est le chantier n° 1 de Roméo.

## 5. Zones d'intensité : des conventions à ± 7 bpm près

Formules :

```
Zone %FCmax : HR = f · FCmax                                  (FCmax = 185, reference.ts)
Karvonen    : HR = HRrest + f · (FCmax − HRrest)
Friel (FC)  : Z1 < 85 % LTHR ; Z2 85–89 ; Z3 90–94 ; Z4 95–99 ; Z5a 100–102 ; Z5b 103–106 ; Z5c > 106
Friel (allure, % de l'allure seuil en temps/km) :
              Z1 > 129 % ; Z2 114–129 ; Z3 106–113 ; Z4 99–105 ; Z5a 97–100 ; Z5b 90–96 ; Z5c < 90
LTHR (test Friel) = FC moyenne des 20 dernières min d'un contre-la-montre de 30 min, seul
```

Les zones et le test viennent de Friel ([TrainingPeaks](https://www.trainingpeaks.com/learn/articles/joe-friel-s-quick-guide-to-setting-zones/)). Les pourcentages fixes de FCmax sont une **convention**. Chez 50 cyclistes entraînés, le premier seuil ventilatoire tombe à **81,4 ± 3,9 % FCmax** : un écart-type correspond à environ 7 bpm pour FCmax = 185, et des zones fixes classent mal certains individus ([Zone 2, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11986187/)). Ces données viennent du cyclisme, pas de coureurs de 20 ans.

Valeurs pour FCmax = 185 (calcul de l'auteur) :

| %FCmax | bpm |
|---|---|
| 70 % | 130 |
| 75 % | 139 |
| 78 % | 144 |
| 80 % | 148 |
| 85 % | 157 |
| 90 % | 167 |

Avec Karvonen et une FC de repos de 50 bpm (hypothèse) : 60 % = 131, 70 % = 145, 80 % = 158 bpm.

Avec une allure seuil de 4:07/km, la Z2 d'allure de Friel va de **4:42 à 5:19/km**. L'allure marathon cible de **4:58/km tombe en Z2**, ce qui confirme qu'elle est facile pour lui en puissance.

Les allures Daniels issues du VDOT 52 (calcul de l'auteur, pourcentages des implémentations courantes) :

| Type | % du VDOT | Allure |
|---|---|---|
| E | 59–74 % | 5:40 à 4:44/km |
| T | 88 % | ≈ 4:07/km |
| I | 95–100 % | 3:52 à 3:42/km |

Ces pourcentages sont **[À vérifier]** sur le calculateur officiel. Pour M, l'app utilise l'objectif de 4:58/km, pas les 4:22/km équivalents au VDOT. Les plafonds de volume par type d'allure publiés par Daniels (par exemple M ≤ 20 % du volume hebdo) peuvent servir de repères ([V.O2](https://vdoto2.com/LearnMore/TrainingDefinitions)).

Règle `isEasyRun()` [Conception] :

- au moins 80 à 90 % du temps sous `plafond_E`, en excluant les 5 à 10 premières minutes ;
- `plafond_E = min(0,78–0,80 × FCmax ; 0,89 × LTHR si LTHR connue)`, soit 144 à 148 bpm aujourd'hui.

Afficher que c'est une convention, avec une incertitude de ±7 à 10 bpm. Deux réserves : FCmax = 185 doit être confirmée comme **mesurée**, car 5 bpm d'erreur décalent toutes les zones ; et la LTHR estimée à partir de la FC du 10 km est une inférence non sourcée.

Pour la **cadence**, D22 stocke la cadence d'un seul pied : en pas/min, cela fait `2 × (cadence + fractional_cadence)`. Augmenter la cadence de 5 à 10 % réduit l'absorption d'énergie au genou (−20 % et −34 %), mais **pas significativement à la cheville** ([Heiderscheit 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3022995)). La cadence reste donc descriptive : pas de cadence cible « pour le tendon ».

## 6. Découplage : utile en tendance sur les sorties longues, pas comme diagnostic

```
Partie régulière : exclure les 10 premières min (et l'échauffement), couper en 2 moitiés de durée égale
EF_k          = vitesse moyenne_k [m/min, ajustée à la pente si l'altitude est fiable] / FC moyenne_k
découplage_%  = (EF_1 − EF_2) / EF_1 × 100
Préconditions : ≥ 60 min pour une sortie longue (minimum TrainingPeaks : 20 min) ;
                allure régulière (CV faible) ; pas de fractionné ; couverture FC ≥ 80 % ;
                sinon null + raison
```

TrainingPeaks définit l'EF comme l'allure normalisée en pente divisée par la FC. Un découplage **inférieur à 5 %** y indique une « bonne endurance aérobie » ; les efforts courts sont « moins valides » et le fractionné invalide la mesure ([TrainingPeaks](https://help.trainingpeaks.com/hc/en-us/articles/204071724-Aerobic-Decoupling-and-Efficiency-Factor)). La formule elle-même n'y est pas publiée : (EF₁ − EF₂)/EF₁ est l'implémentation usuelle.

Lecture de l'indicateur [Convention] :

| Découplage | Lecture |
|---|---|
| < 5 % | sous le repère conventionnel |
| 5–10 % | à surveiller |
| > 10 % | nettement au-dessus du repère |

Exemple (calcul de l'auteur, valeurs fictives) : une première moitié à 4:55/km et 142 bpm, puis une seconde à 5:00/km et 150 bpm, donnent un découplage de **6,9 %**.

Les preuves sont **mitigées**. Smyth et al. calculent en course un ratio %FCmax / vitesse ajustée, comparé entre les km 35–40 et 5–10. Sur 82 303 marathoniens, un découplage plus faible va avec des temps plus rapides (moyenne 1,16 ; début à 25,2 km en moyenne). Les auteurs qualifient eux-mêmes de **seuils arbitraires** leurs catégories < 1,10, 1,10–1,20 et ≥ 1,20 ([Smyth et al. 2022](https://link.springer.com/article/10.1007/s40279-022-01680-5)). Avec la même méthode, 18 coureurs du marathon de Londres ne montrent **aucune association** avec la performance (r = −0,058) ([Durabilité, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12547624/)).

Variante « début de dérive » [Conception, transposée de Smyth à l'entraînement] : ratio FC/vitesse par km, normalisé sur la moyenne des km 2 à 5. Le début est le premier km à partir duquel le ratio reste au-dessus de 1,025 jusqu'à la fin.

Facteurs de confusion à afficher : chaleur, dénivelé, capteur optique, ravitaillement, et **une première moitié trop rapide**. Ce dernier point fait de l'indicateur un retour direct sur la gestion d'allure de Roméo.

Ne pas affirmer « endurance insuffisante » : aucun essai ne montre que viser moins de 5 % à l'entraînement améliore le temps marathon.

## 7. Volume et Achille : la douleur du lendemain prime sur les ratios

### La règle des 10 % n'a pas de preuve

Le seul essai randomisé, chez 532 débutants, ne montre aucun effet de la règle des 10 % : 20,8 % de blessés contre 20,3 %, P = 0,90 ([Buist 2008](https://research.rug.nl/en/publications/no-effect-of-a-graded-training-program-on-the-number-of-running-r/)). Deux revues systématiques concluent qu'elle n'est « pas justifiée » ([Damsted 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6253751) ; [Fredette et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9528699)).

Les cohortes pointent plutôt une zone **au-delà de +20 à 30 %/semaine**, avec des intervalles larges :

- Nielsen 2014 : HR 1,59 (IC 0,96–2,66), non significatif ([Nielsen 2014](https://vbn.aau.dk/da/publications/excessive-progression-in-weekly-running-distance-and-risk-of-runn)) ;
- Damsted 2019 : +22,6 % de risque à J21 seulement ([Damsted 2019](https://researchportal.lih.lu/en/publications/the-association-between-changes-in-weekly-running-distance-and-ru/)).

Le signal le plus exploitable est celui de **Garmin-RUNSAFE** : la distance d'une **séance** comparée à la plus longue séance des 30 jours précédents. Comparé à « ≤ +10 % », le risque de blessure de surmenage est de HR **1,64** pour +10 à 30 %, **1,52** pour +30 à 100 % et **2,28** au-delà de +100 % ([Garmin-RUNSAFE 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110)). La population est différente de Roméo : 45,8 ans en moyenne et 9,5 ans d'expérience. L'étude est observationnelle et les blessures sont auto-déclarées.

Cela **contredit la consigne du projet**, « +10 %/semaine max » : elle doit rester un repère de confort dans le plan, pas une règle de sécurité présentée comme prouvée.

### Volume et sortie longue

Dans la cohorte INSPIRE (441 marathoniens), moins de 40 km/semaine coûte **+6,3 min**, et une sortie longue de moins de 25 km **+13,4 min**, **sans hausse du risque de blessure** pour des volumes plus élevés. Une sortie de plus de 35 km n'apporte pas de gain démontré ([Fokkema et al. 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7496388/)).

Partir de la sortie longue actuelle de 22,6 km pour atteindre 32 km par paliers de +10 % ne demande qu'**environ 4 paliers** (calcul de l'auteur) : c'est compatible avec le calendrier jusqu'en avril.

Pour l'affûtage, la méta-analyse de Bosquet donne **2 semaines**, avec un volume réduit de **41 à 60 %** et une intensité et une fréquence maintenues ([Bosquet 2007](https://pubmed.ncbi.nlm.nih.gov/17762369/)).

### Le modèle de surveillance de la douleur

Plutôt qu'une règle d'arrêt, on code un modèle de surveillance de la douleur :

- un essai randomisé montre que continuer à courir avec surveillance de la douleur ne fait pas moins bien que 6 semaines de repos actif ([Silbernagel 2007](https://search.pedro.org.au/search-results/record-detail/18389)) ;
- les seuils opérationnels sont une douleur **≤ 5/10 pendant ou juste après l'effort**, et un **retour au niveau de base le lendemain matin** ([PMC7905015](https://pmc.ncbi.nlm.nih.gov/articles/PMC7905015)) ;
- il faut évaluer les symptômes « surtout le lendemain » ([Silbernagel 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7249277)) ;
- la recommandation de pratique clinique de 2024 indique que le repos complet n'est pas recommandé, et qu'il faut poursuivre les activités dans la tolérance à la douleur ([CPG JOSPT 2024](https://www.orthopt.org/uploads/content_files/files/Achilles_Pain_revision_2024.pdf)).

Les seuils sont définis sur une échelle 0–10. La base stocke une douleur **1–5** (D33). La conversion provisoire place le seuil « 5/10 » vers **3/5** [Conception, non validée] :

| Échelle 1–5 | ≈ 0–10 |
|---|---|
| 1 | 0–1 |
| 2 | 2–3 |
| 3 | 4–5 |
| 4 | 6–7 |
| 5 | 8–10 |

**Fiche volume et Achille**

| Rubrique | Contenu |
|---|---|
| **Entrées** | Distance par séance (courses seulement, marche exclue) ; volume hebdo (D28) ; `daily_checkin.pain` (matin) ; `journal_entry.pain` (après séance). |
| **Manquants** | Matin sans réponse : pas d'alerte, et pas de report de la veille. Dans la référence des 7 jours, seuls les jours renseignés comptent. |
| **Afficher** | Les messages factuels du tableau d'alertes, avec leur source. Un avertissement global : l'app n'est pas un dispositif médical, les seuils viennent d'études de groupe et montrent des associations, pas une prédiction individuelle. |
| **Ne pas affirmer** | Un diagnostic, un « risque x % », « blessure probable », ou un programme d'exercices. Le contenu d'un programme de renforcement relève du professionnel consulté. |

## Choix d'implémentation consolidés

| Métrique | Statut | Fonction `src/engine/` (proposée) | Base |
|---|---|---|---|
| sRPE (UA) | **Principale**, alimente le PMC | `load/srpe.ts` | [Publié] |
| Chaîne de repli et `load_source` | Obligatoire | `load/dailyLoad.ts` | [Conception] |
| TRIMP de Banister à la seconde | Secondaire et contrôle ; `null` si couverture FC < 80 % | `load/trimp.ts` | [Publié], constantes [À vérifier] |
| rTSS approché | Base d'imputation pour les séances sans FC ni RPE ; jamais présenté comme TSS TrainingPeaks | `load/rtss.ts` | [Convention] |
| Edwards, Lucia, hrTSS par table | Non implémentés | — | — |
| CTL / ATL / TSB | Affichage descriptif ; α = 1 − e^(−1/τ), τ = 42 et 7 ; TSB de la veille | `load/pmc.ts` | [Publié] + [Convention] |
| ACWR | Pas en V1 ; sinon onglet avancé sans zones | `load/acwr.ts` | littérature divisée |
| Monotonie et strain | Secondaires, sans alerte ; sd de population ; `null` si sd = 0 | `load/monotony.ts` | [Publié], seuil [À vérifier] |
| Score de forme | Principal pour l'écran Aujourd'hui ; z-scores, bande −0,5 sd, couverture, calibration | `readiness/*.ts` | seuil [Publié], reste [Conception] |
| Prédiction | Fenêtre (Riegel 1,07 / VDOT / Tanda avec `inDomain`) ; pas de Vickers en V1 | `predict/*.ts` | [Publié] + [Convention] |
| Zones | %FCmax par défaut, LTHR quand mesurée ; `isEasyRun()` | `zones/*.ts` | [Convention] |
| Découplage | Sorties longues régulières seulement ; `null` + raison sinon | `drift/decoupling.ts` | [Convention], preuves mitigées |
| Cadence | Descriptive, en pas/min = 2 × cadence FIT | `stream/cadence.ts` | D22 |

### Règles d'alerte, par ordre de priorité

| # | Règle | Seuil | Message (sans vocabulaire médical) | Source et niveau |
|---|---|---|---|---|
| A1 | Signes de rupture déclarés (claquement, douleur brutale, impossible de monter sur la pointe du pied) | Toute réponse oui | « Arrête la séance et consulte rapidement un professionnel de santé. » Aucun autre conseil. | [NHS](https://www.rightdecisions.scot.nhs.uk/refhelp-nhs-ayrshire-and-arran/orthopaedicsmsk/foot-and-ankle/achilles-tendon-rupture/) [Publié, référentiel clinique] — **aucun champ de saisie n'existe** |
| A2 | Douleur au réveil (`daily_checkin.pain`) | ≥ 4/5 → feu rouge, score plafonné à 29 | « Douleur élevée signalée : pas de séance de qualité aujourd'hui. Si elle persiste, demande l'avis d'un professionnel. » | Silbernagel [Publié] + conversion [Conception] |
| A3 | Douleur au réveil non revenue à la base | = 3/5, **ou** ≥ +1 point par rapport à la moyenne des 7 jours précédents renseignés → feu au plus orange, score plafonné à 49 | « Ta douleur ce matin n'est pas revenue à ton niveau habituel. Le modèle de surveillance de la douleur suggère d'alléger la prochaine séance. » | [PMC7905015](https://pmc.ncbi.nlm.nih.gov/articles/PMC7905015) [Publié] + seuils [Conception] |
| A4 | Douleur après séance (`journal_entry.pain`) | ≥ 3/5 avertissement ; ≥ 4/5 avertissement fort | « Douleur au-delà du repère du modèle (≈ 5/10). » | [Silbernagel 2007](https://search.pedro.org.au/search-results/record-detail/18389) [Publié] |
| A5 | Persistance | 3 matins consécutifs ≥ 3/5, ou tendance haussière sur 7 à 14 jours, ou pas d'amélioration après 2 semaines d'allègement | « Demande l'avis d'un kiné ou d'un médecin du sport. » | [CPG 2024](https://www.orthopt.org/uploads/content_files/files/Achilles_Pain_revision_2024.pdf) ; durées [Conception] |
| A6 | Pic de séance par rapport à la plus longue séance des 30 jours | Info au-delà de +10 % ; avertissement au-delà de +30 % ; alerte forte au-delà de +100 % | « Ta séance dépasse de 35 % ta plus longue sortie des 30 derniers jours. Dans une grande étude, ce type de pic était associé à plus de blessures de surmenage. » | [Garmin-RUNSAFE](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110) [Publié, cohorte] |
| A7 | Volume hebdo par rapport à la moyenne des 3 à 4 semaines précédentes | Avertissement au-delà de +20 à 30 % (défaut : 30 %) | Message factuel, sans pourcentage de risque | [Nielsen 2014](https://vbn.aau.dk/da/publications/excessive-progression-in-weekly-running-distance-and-risk-of-runn), [Damsted 2019](https://researchportal.lih.lu/en/publications/the-association-between-changes-in-weekly-running-distance-and-ru/) [Publié, faible] |
| A8 | Feu orange ou rouge ≥ 5 jours sans douleur | — | « Écart prolongé : revois le contexte (stress, sommeil, plan). » | [Conception], leçon de Vesterinen |
| I1 | Volume moyen sur 4 semaines pendant le bloc spécifique | < 40 km/sem (information de performance, pas de blessure) | — | [Fokkema 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7496388/) |
| I2 | Affûtage | Volume non réduit d'environ 40 à 60 %, ou fréquence et intensité qui chutent | — | [Bosquet 2007](https://pubmed.ncbi.nlm.nih.gov/17762369/) |
| — | ACWR, règle des 10 %, monotonie | **Aucune alerte** | — | [Buist 2008](https://research.rug.nl/en/publications/no-effect-of-a-graded-training-program-on-the-number-of-running-r/), [Impellizzeri 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7534938) |

Règles produit [Conception] : **une seule alerte de charge par séance** ; les alertes de douleur passent avant les alertes de charge ; les rappels non urgents sont plafonnés, pour éviter la lassitude.

Le rappel « fluoroquinolones », facteur de risque tendineux cité par la recommandation de 2024, n'a pas de donnée d'entrée. Il peut figurer dans un texte d'aide statique (« parles-en à ton médecin »), sans logique.

## Décisions ouvertes et vérifications avant de coder

| # | Question | Recommandation | Pourquoi c'est bloquant |
|---|---|---|---|
| O1 | Échelle de douleur : 1–5 (D33) ou 0–10 ? | Passer `pain` en **0–10** (matin et après séance) : les seuils publiés sont en 0–10. Sinon, garder la conversion provisoire et l'étiqueter. | Les règles A2 à A5 en dépendent ; une migration est plus simple avant février. |
| O2 | Seuil A3 : +1 ou +2 points ? | **+1** (sur 1–5), plus fidèle à « retour à la base ». Les notes de recherche divergeaient (+1 dans l'une, +2 dans l'autre). | Fréquence des alertes. |
| O3 | Charge de l'historique sans RPE (avril → novembre) | Imputer et marquer, ou démarrer le PMC au début du journal. | CTL fausse ou en calibration jusqu'en janvier. |
| O4 | Durée de la sRPE : `elapsed_time_s` ou `moving_time_s` ? | `elapsed_time_s` (durée de séance). | Cohérence de toute la série de charge. |
| O5 | Le TSB du matin utilise-t-il les valeurs de la veille ? | Oui, à écrire dans DECISIONS. | Tests unitaires. |
| O6 | Que vaut exactement `hrv_ms` = `lastNightAvg` Garmin (rMSSD moyen nocturne ?) | Vérifier sur les échantillons de M1 et la doc Garmin ; aucune validation Garmin contre ECG n'a été trouvée. | Applicabilité de ln rMSSD et des planchers. |
| O7 | FCmax de 185 : mesurée ou estimée ? FC de repos de référence ? | Confirmer et stocker dans `reference.ts`. | Zones, TRIMP, Karvonen. |
| O8 | Champ « signes d'alerte » (A1) | Ajouter trois cases à cocher au journal après séance, ou renoncer à A1. | Pas d'entrée aujourd'hui. |
| O9 | Calcul de P (Tanda) : allure moyenne pondérée par la distance (temps total / distance totale) ? | Oui, marche exclue (D28). | Reproductibilité de la prédiction. |
| O10 | Calendrier : K ≈ 50 km/sem du 21/02 au 18/04, en plein départ à l'EPFL ; date du marathon d'Annecy encore provisoire | Arbitrage du plan, hors moteur. | La fenêtre Tanda est ancrée sur la date de course. |
| O11 | Consigne projet « +10 %/semaine max » contre les preuves | La garder comme repère de plan et coder A6/A7 comme alertes. | Contradiction à signaler (règle 6 de CLAUDE.md). |

Points à vérifier sur les sources primaires, qui n'ont pas été lues :

- les constantes 0,64/1,92 sur Banister 1991 et Morton 1990 ;
- les coefficients de Vickers (« Additional file 1 ») ;
- les pourcentages E, T, I et R contre le calculateur officiel de Daniels ;
- le seuil de monotonie de 2,0 (Foster 1998) ;
- le texte intégral de Silbernagel 2007 (règle « pas d'aggravation d'une semaine à l'autre ») ;
- l'ampleur du couplage chez Lolli ;
- la règle du délai de 30 min pour la RPE.

## Conclusion

Ce qui change par rapport à l'intuition de départ : les métriques les plus « scientifiques » d'apparence (ACWR, TSB, règle des 10 %, score 0–100) sont les moins étayées. Les plus humbles sont les plus défendables : une RPE multipliée par une durée, un questionnaire comparé à sa propre moyenne, une douleur notée le lendemain matin. Pour Target 42, c'est une bonne nouvelle d'architecture. Le moteur peut produire des chiffres honnêtes même avec une montre en panne, et chaque capteur ajouté vient affiner sans rien conditionner. La discipline à tenir en code est la traçabilité : une source par charge, une couverture par score, un domaine de validité par prédiction et un niveau de preuve par alerte.

Sur le fond, les données disent aussi quelque chose au projet lui-même. Avec un VDOT de 52 contre 44,6 requis, sub-3:30 n'est pas une question de vitesse. Il dépend de trois leviers : environ 50 km/semaine tenus sur les 8 dernières semaines, une sortie longue portée de 22,6 à environ 32 km en quatre paliers, et un tendon qui revient à sa base chaque matin. Ces trois courbes méritent l'écran principal. La prédiction de temps n'en est que la conséquence.
