# ECT OS — Feuille de route (25/12/2026)

## Ce que l'audit a trouvé
**Ça marche, on garde** : PWA hors ligne 4 onglets ; fiches de cours (droit/éco/mgmt/maths, 225 Ko, tirées des polys) ; 205 questions orales (`oral.json`) ; machine à exos de maths (correction calculée, jamais fausse) ; carnet d'erreurs ; agenda DS/khôlles avec notes ; munitions (jurisprudences, chiffres, exemples) ; journal du matin rédigé via l'abonnement Claude (tâche planifiée) ; Colleur IA sur claude.ai (IA de l'abonnement + dictée + voix).

**Les vrais problèmes**
1. Les briques ne se parlent pas : erreurs, colleur, flashcards (Leitner), agenda vivent chacune dans leur clé `localStorage`. Aucune notion de « lacune » commune, aucune priorisation.
2. Le colleur pose des questions de cours (« Définis… »). Ce n'est pas une khôlle : pas de sujet, pas de préparation, pas d'exposé, relances limitées à « ce qui manque ».
3. Le journal ne dit pas *comment* utiliser l'actu en copie.
4. `app.js` = 117 Ko d'un seul tenant ; design correct mais générique.
5. **Contrainte dure** : la PWA ne peut pas appeler Claude sur l'abonnement. Seuls les artifacts claude.ai et les tâches planifiées le peuvent. D'où l'architecture ci-dessous.

## Architecture
```
            ┌──────────── PWA (iPhone, hors ligne) ────────────┐
 polys ──►  │ data/*.json   core/profil ◄── erreurs, notes,    │
 (Claude)   │               core/srs        SRS, colleur       │
            │               core/priorite ─► « Maintenant »    │
            └──────▲──────────────────────────────┬────────────┘
     #bilan=code   │                              │ lien + contexte (matière, chapitre, lacunes)
            ┌──────┴──────── artifacts claude.ai (abonnement) ┐
            │ Khôlleur v2 (voix)   ·   Correcteur de copies    │
            └──────────────────────────────────────────────────┘
 journal : RSS (Action) → tâche planifiée Claude (abonnement) → latest.json
```

## Principe n°1 : un seul écran compte
Le 07/12 Adam a fait supprimer flashcards, quiz et jeux : trop d'outils, ça le dégoûtait. Donc ECT OS n'est **pas** 10 onglets.
L'écran d'accueil = « Maintenant » : une action, sa durée, pourquoi, un bouton « Go ». Tout le reste est à un geste mais caché.
Une fonctionnalité qui n'alimente pas « Maintenant » ou n'en sort pas n'a pas sa place.

## Direction artistique (consigne pour Codex)
- Identité : « cahier de concours » — papier chaud clair / encre profonde en sombre, une seule couleur d'accent, une couleur discrète par matière (filet ou pastille, jamais d'aplat). Typo : une serif de titrage sobre + une sans-serif lisible pour le corps, chiffres tabulaires.
- Hiérarchie par la typo et l'espace, pas par des cartes. Listes avec filets fins. Un tableau de bord = quelques chiffres + barres fines, pas de mosaïque.
- Mouvements : 150–220 ms, `prefers-reduced-motion` respecté. Pas d'emoji décoratif, pas de dégradé, pas d'ombre lourde.
- iPhone d'abord : zones sûres, barre d'onglets en bas, cibles ≥ 44 px, lisible d'une main. Bureau : 2 colonnes max.
- Livrable : captures avant/après iPhone 15 + 1440 px, clair et sombre.

## Lots
| # | Lot | Qui | Critère de fin |
|---|-----|-----|----------------|
| 0 | Socle moteur `core/` + tests + AGENTS/HANDOFF | Claude | `npm test` vert ✅ |
| 1 | DA + coque + écran Maintenant (maquette branchée sur données factices) | Codex | captures validées par Claude et Adam |
| 2 | Brancher `core/` : bouton « Que travailler maintenant ? », lacunes depuis erreurs/colleur/agenda, migration Leitner, import `#bilan=` | Codex | tests UI Playwright : bilan importé → lacune → action proposée |
| 3 | Mémorisation : écran SRS 4 boutons, 7 types, carte auto à chaque lacune | Codex (règles : Claude) | une erreur ajoutée crée une carte qui revient le jour même |
| 4 | Bibliothèque : index unifié (fiches, munitions, cartes, vocab, actus gardées) + recherche instantanée | Codex | recherche < 50 ms sur iPhone, chaque entrée liée matière + chapitre |
| 5 | Khôlleur v2 (artifact) : formats par matière (voir ci-dessous), rend un code bilan | Claude (pédagogie, prompts, grilles) + Codex (UI) | une khôlle droit complète testée par Adam |
| 6 | Journal v2 : champs notion / auteur / usage en copie / accroche / vocabulaire + « Garder » → bibliothèque | Claude (consigne + validation) + Codex (UI) | 3 éditions réelles relues |
| 7 | Simulateur de concours : sujets originaux générés par Claude à partir des annales/DS importés dans le projet, chrono dans la PWA, correction dans l'artifact | Claude + Codex | 1 sujet par matière relu par Claude |

## Khôlles réelles en ECT (cible du lot 5)
- **Droit** : situation juridique concrète tirée au sort, 15–20 min de préparation, exposé en syllogisme (faits qualifiés → problème de droit → majeure → mineure → conclusion), puis le khôlleur attaque la qualification, la règle, l'exception. Note sur la méthode autant que la règle.
- **Économie** : sujet type « question de réflexion » ou document (graphique/texte d'actu), préparation, exposé plan en 2 parties, puis relances sur mécanismes, auteurs, chiffres, contre-exemples.
- **Management** : mini-cas d'entreprise réelle, préparation, diagnostic + recommandation avec théorisations (méthode TAC), objections du khôlleur (« et si le concurrent réagit ? »).
- **Anglais / Espagnol** : article d'actualité, préparation, résumé + commentaire, puis conversation ; évaluation séparée fond / langue (erreurs de grammaire et vocabulaire relevées).
- **Maths** : exercice au tableau, le khôlleur intervient sur la rédaction et la justification.
- Pour chaque matière : grille de notation explicite, comportement adaptatif (le khôlleur creuse là où ça casse, monte la difficulté quand ça tient), bilan final + code bilan. Consignes réelles des profs d'Adam à intégrer dès qu'il les envoie.
