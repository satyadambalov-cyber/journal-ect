# HANDOFF — Claude ⇄ Codex

## En cours
- [codex] Lot 2 sur codex/moteur, depuis main après fusion de la PR #28. Direction 1 validée par Adam.
- Lien #bilan= ou Moi → Réglages → Importer un bilan. Le carnet centralise les points importés, les erreurs du colleur et les points saisis via « À revoir » sur une épreuve passée. Les notes identifiables par chapitre alimentent la maîtrise. Aucun seuil de note ajouté.
- Le profil ect:lacunes est reconstruit depuis le carnet à chaque modification. Les entrées maîtrisées quittent les priorités. Les bilans restent dans ect:bilans pour éviter les doublons. Sauvegarde étendue aux bilans et au SRS. Ancien Leitner conservé, priorité aux états SRS existants.
- Cache v36. Aucun changement de core. Correction UI du colleur pour conserver les questions dépliées à l’arrivée des articles.
- Vérification avec npm test et node tests/ui/moteur.cjs (Playwright accessible, PW_CHANNEL=msedge pour Edge, CAPTURES=docs/moteur pour les PNG). Safari physique reste à vérifier.

## À faire pour l'autre agent (Codex)
Prendre les lots dans l’ordre, une branche et une PR par lot. Détails et critères dans docs/ROADMAP.md.
3. **Lot 3 — Mémorisation** (`codex/srs`) : écran de révision sur `core/srs.js` (4 boutons, 7 types de cartes, cartes auto depuis erreurs). Relier le cycle fiche → exercice → vérification au profil, actuellement dérivé du carnet. Les deux boutons de révision existants utilisent déjà grade().
4. **Lot 4 — Bibliothèque** (`codex/biblio`) : index unifié + recherche instantanée.

## Décisions prises (ne pas rediscuter)
- On garde la PWA statique (GitHub Pages, sans build). Pas de framework.
- Pas d'API payante. IA en direct = artifacts claude.ai ; contenu pré-généré = tâche planifiée Claude (journal).
- Le moteur pédagogique (`public/core/`) appartient à Claude : Codex peut corriger un bug mais pas changer les règles (coefficients, cycle des lacunes, intervalles SRS) sans noter un désaccord ici.
- Le contenu de cours vient des polys d'Adam, jamais du programme général.

## Points de désaccord ouverts
- (aucun)
