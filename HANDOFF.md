# HANDOFF — Claude ⇄ Codex

## En cours
- [codex] Lot 1 sur codex/da-coque depuis main. Direction 1 « Cahier de concours » intégrée. Comparatif dans docs/da/index.html et 12 PNG dans docs/da/captures/. Cache v35. Tests Node 9/9 et parcours Playwright sous Edge, iPhone 15 émulé et bureau. Reste la validation visuelle et un essai Safari sur appareil.
- « Maintenant » projette agenda, carnet et résultats du colleur en mémoire. Go ouvre la relecture ciblée, le chapitre ou le journal. Si le moteur renvoie 25 min pour 10 disponibles, la séance est raccourcie à une question ou une lecture. Aucun changement de core. Lot 2 à poursuivre pour le profil persistant, les cartes et le bilan.
- [claude] Socle ECT OS : `public/core/` (srs, profil, priorite) + tests + feuille de route — branche `claude/project-thread-k2vq2d` — fusionné dans main (PR #27)

## À faire pour l'autre agent (Codex)
Prendre les lots **dans l'ordre**, une branche et une PR par lot. Détails et critères dans `docs/ROADMAP.md`.
1. Faire valider les pistes et les captures du lot 1 par Adam et Claude avant fusion.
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
