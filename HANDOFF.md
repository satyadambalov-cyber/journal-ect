# HANDOFF — Claude ⇄ Codex

## En cours
- [claude] Socle ECT OS : `public/core/` (srs, profil, priorite) + tests + feuille de route — branche `claude/project-thread-k2vq2d` — fait, PR ouverte

## À faire pour l'autre agent (Codex)
Prendre les lots **dans l'ordre**, une branche et une PR par lot. Détails et critères dans `docs/ROADMAP.md`.
1. **Lot 1 — Direction artistique + coque** (`codex/da-coque`) : système de design dans `styles.css`, nouvelle nav, écran « Maintenant ». Livrer les captures iPhone + bureau dans la PR.
2. **Lot 2 — Branchement du moteur** (`codex/moteur`) : brancher `core/` dans `app.js` (bouton « Que travailler maintenant ? », lacunes depuis le carnet d'erreurs/colleur/agenda, migration `leitner` → `srs`, import `#bilan=`).
3. **Lot 3 — Mémorisation** (`codex/srs`) : écran de révision sur `core/srs.js` (4 boutons, 7 types de cartes, cartes auto depuis erreurs).
4. **Lot 4 — Bibliothèque** (`codex/biblio`) : index unifié + recherche instantanée.

## Décisions prises (ne pas rediscuter)
- On garde la PWA statique (GitHub Pages, sans build). Pas de framework.
- Pas d'API payante. IA en direct = artifacts claude.ai ; contenu pré-généré = tâche planifiée Claude (journal).
- Le moteur pédagogique (`public/core/`) appartient à Claude : Codex peut corriger un bug mais pas changer les règles (coefficients, cycle des lacunes, intervalles SRS) sans noter un désaccord ici.
- Le contenu de cours vient des polys d'Adam, jamais du programme général.

## Points de désaccord ouverts
- (aucun)
