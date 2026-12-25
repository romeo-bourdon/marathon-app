# NOTES — journal de bord (Antigravity)

Une entrée par tâche : date, tâche, ce qui a été fait, tests, ce qui bloque.

---

## 2026-12-15 — Audit et corrections mobile (390 px) / PC (1280 px) des écrans phase 4 (`p4-science-ui`)

### Fait (avant / après)
Aucun calcul métier ni logique de `src/engine/` ou `src/db/` modifié ; uniquement les tokens existants de `src/app/globals.css` (aucune couleur en dur).

- **Navigation (`src/components/ui/app-nav.tsx`, `src/components/ui/bottom-nav.tsx`)**
  - *Avant* : lien logo « Target 42 » mesuré à `116,5 × 32 px` (< 44 px en hauteur) ; onglets sans `whitespace-nowrap`.
  - *Après* : logo en `min-h-(--touch-min)` (`116,5 × 44 px`) ; les 6 onglets (`Aujourd'hui`, `Plan`, `Séances`, `Journal`, `Données`, `Coach`) mesurent `65 × 64 px` chacun à 390 px, sur une ligne, non tronqués (`whitespace-nowrap px-0.5`).
- **Échelle de douleur 0–10 et RPE 1–10 (`src/components/ui/scale-input.tsx`)**
  - *Avant* : rayon `rounded-md` (16 px) sur des cases de 27–31 px de large donnant des gélules écrasées ; `<fieldset>` sans `min-w-0` ; extrêmes sans `gap-2`.
  - *Après* : rayon `rounded-sm` (4 px) sur les échelles 10–11 cases et `rounded-ctl` (12 px, `DESIGN.md` v2.2) sur les échelles 1–5 ; `min-w-0 leading-none` ; les 11 cases 0–10 tiennent sur une ligne (`30,7 × 44 px` dans `Sheet`, `26,9 × 44 px` dans la carte `/journal`) et `10` reste net et lisible.
- **Cases « signes d'alerte » (`src/app/journal/fields.tsx`)**
  - *Avant* : la 1ʳᵉ case à cocher (`Claquement ou sensation de coup…`) rétrécissait en flex à `17,9 × 20 px` ; pas de `focus-ring` ; pas de retour visuel de ligne cochée.
  - *Après* : `shrink-0 focus-ring accent-alert` → toutes les cases restent à `20 × 20 px` dans des lignes tactiles de `44–52 px`, avec fond `alert-soft` à la sélection.
- **Panneaux de saisie (`src/components/ui/sheet.tsx`)**
  - *Avant* : pied de formulaire sans marge `env(safe-area-inset-bottom)` sur iPhone PWA.
  - *Après* : `pb-[calc(var(--space-4)+env(safe-area-inset-bottom))] lg:pb-4`.
- **Accueil `/` — Cartes Forme et Alertes (`src/app/page.tsx`, `src/components/ui/score-card.tsx`, `src/components/ui/alerts-card.tsx`, `src/components/ui/card.tsx`)**
  - *Avant* : colonne texte à côté de la jauge sans `min-w-0 flex-1` ; en-têtes de cartes sans `flex-wrap` ; items d'alertes sans séparateur ni `min-w-0` sur le titre ; badges texte sans `whitespace-nowrap`.
  - *Après* : `min-w-0 flex-1` sur `ScoreCard`, séparateurs `divide-y divide-line` et `min-w-0` sur `AlertsCard`, `flex-wrap` sur `Card`, `whitespace-nowrap` sur les badges.
- **Données (`/donnees`, `src/app/donnees/page.tsx`)**
  - *Avant* : tableau 5 colonnes « Forme du jour » écrasé à 390 px (`z` et `Poids` collés, tirets fusionnés `——`, `40 %` et `51,40 ± 4,12` coupés sur 2 lignes) ; 4 liens tactiles à 17 px de haut ; grille 6 stats PMC décalée verticalement quand « Charge estimée (42 j) » passait sur 2 lignes ; `%` et unités coupés en fin de ligne.
  - *Après* : liste structurée sans collision sur mobile (`sm:hidden`) + tableau 5 colonnes aéré dès `sm:` (`pl-3 whitespace-nowrap`) ; boutons `ButtonLink` (`48 px`) pour « Régler les paramètres », « En parler au coach » et « Échéances » ; liens ≥ 44 px sur « Footings faciles » et « Dérive cardiaque » ; valeurs alignées en tête dans les grilles `<dl>` ; espaces insécables avant `%`, `bpm`, `/km`.
- **Réglages (`/reglages`, `src/app/reglages/page.tsx`)**
  - *Avant* : lien « Retour aux données » noyé dans le texte (19 px de haut) ; `<textarea>` en `text-body-sm` (14 px, déclenche le zoom auto sur iOS Safari) ; bouton « Enregistrer » non pleine largeur sur mobile.
  - *Après* : lien retour `‹ Données` en tête (`90 × 44 px`, même motif que `/seances/[id]`) ; `<textarea>` en `text-body` (16 px) + `border-line-strong` + `focus-ring` ; bouton `block` (`316 × 48 px` sur mobile, largeur contenu sur PC).
- **Coach (`/coach`, `src/app/coach/page.tsx`, `src/app/coach/chat.tsx`)**
  - *Avant* : bouton « Effacer » `52,5 × 24 px` et 4 suggestions à `30 px` de haut (< 44 px) ; champ `position: sticky` flottant à 192 px au-dessus de la barre d'onglets à 390×844 et masquant les suggestions/messages à 390×480 (clavier virtuel) ; `shadow-sm` et `disabled:opacity-50` hors tokens.
  - *Après* : conteneur plein écran `h-[calc(100dvh-var(--header-height)-var(--nav-height)-env(safe-area-inset-bottom))]` avec zone messages+suggestions scrollable indépendante (`min-h-0 flex-1 overflow-y-auto`) et champ collé directement au-dessus de la barre d'onglets (`shrink-0`, 0 chevauchement, 0 occultation à 390×480) ; adaptation clavier iOS via `window.visualViewport` (`resize`/`scroll`) ; « Effacer » `66,6 × 44 px`, suggestions `44 px`, bouton `Button` + tokens `shadow-card`, `rounded-pill`, `border-line-strong`.

### Tests
- `npm run lint` : ✅ 0 erreur, 0 avertissement.
- `npm test` : ✅ 29 fichiers, 185 tests passés.
- `npx tsc --noEmit` : ✅ vérifié avant commit.
- `npm run build` : ⚠️ échoue uniquement car Google Fonts (`Barlow`, `Barlow Condensed`) est injoignable depuis ce Mac (comportement déjà connu dans `docs/STATUS.md`).
- Navigateur (`390×844`, `390×480` sur `/coach`, `1280×800`) sur `/`, `/journal`, `/journal/matin`, `/journal/saisie`, `/donnees`, `/reglages`, `/coach` : ✅ 0 débordement horizontal, 0 cible tactile interactive < 44 px sur mobile (hors largeur des 11 cases de l'échelle 0–10 imposée sur une ligne, hauteur = 44 px).

### Ce qui bloque / points d'attention
- **Base locale vs cloud** : la migration `20261210170000_science_coach.sql` a été appliquée sur le Supabase **local** (`supabase migration up`) pour pouvoir lancer l'audit visuel ; elle reste à appliquer sur Supabase **cloud** avant de fusionner `p4-science-ui` dans `main` (D43).
- **Carte `Alertes`** : aucune alerte active dans la base locale au moment de l'audit ; vérifiée dans le code et durcie (`divide-y`, `min-w-0`, badge `whitespace-nowrap`).
- **Build local** : toujours bloqué uniquement par l'accès Google Fonts (`next/font/google`).

### Questions pour le QG
1. **Écart doc (`docs/DESIGN.md` vs D43)** : `docs/DESIGN.md` §3 mentionne encore « 5 destinations » et §6 « Coach hors onglets », alors que D43 a acté 6 onglets (Échéances sous Données). Faut-il mettre à jour `docs/DESIGN.md` ?
2. **Polices locales** : faut-il passer `Barlow` et `Barlow Condensed` en `next/font/local` pour que `npm run build` passe hors ligne / sans Google Fonts sur le Mac ?
