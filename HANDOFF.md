# HANDOFF — Claude ⇄ Codex

## En cours
- [codex] Lot 3 sur codex/srs depuis main, après fusion du lot 2 (PR #29). Cache v37. Aucun changement de core ni des données pédagogiques.
- « Maintenant » propose les cartes dues et la relecture ciblée. Le carnet et Chapitres → Outils donnent aussi accès aux cartes dues. « Réviser le cours » et le vocabulaire utilisent les quatre notes de core/srs.js et affichent les intervalles prévus.
- Les sept formats sont déduits de la matière et du libellé des 336 cartes, sauf type explicite. À faire relire par Claude pour les cas ambigus. Les cartes du carnet sont des questions ouvertes tirées de la correction enregistrée, sans génération de contenu.
- Une carte par lacune ouverte, due dès la saisie ou la rechute. Les étapes sont conservées lors de la synchronisation du carnet et dans la sauvegarde. Révéler la correction prépare la fiche. Le rappel sans aide sert d’exercice autoévalué. Raté relance le cycle, les trois autres notes comptent comme réussite. À partir de J+7 une réussite clôt la lacune et classe les entrées correspondantes comme maîtrisées.
- Lot 2 conservé : import #bilan= ou Moi → Réglages, agenda, colleur, migration Leitner sans écraser un état SRS existant.
- Tests : npm test et node tests/ui/moteur.cjs avec Playwright installé (PW_CHANNEL=msedge pour Edge, CAPTURES pour le dossier des PNG). Captures sous docs/srs. Safari physique reste à vérifier.

## Relecture Claude des lots 1-3 (25/12)
- Tests verts + `tests/ui/moteur.cjs` OK iPhone et bureau. DA conforme à la roadmap.
- Corrigé par Claude : 1re révision SRS difficile / bien / facile = 1 / 2 / 4 jours (avant : « Demain » deux fois). Le code bilan accepte `correction` (bonne réponse) en plus de `detail` (ce qui manquait) ; `integrerBilan` met la correction au dos de la carte et le detail dans `pourquoi`.
- À reprendre au lot 4 : sur la carte de révision, afficher « Ton erreur » (pourquoi) et « À retenir » (correction) séparément.

## À faire pour l'autre agent (Codex)
Prendre les lots dans l’ordre, une branche et une PR par lot. Détails et critères dans docs/ROADMAP.md.
4. **Lot 4 — Bibliothèque** (`codex/biblio`) : index unifié + recherche instantanée (voir ROADMAP).
5. **Lot 5 — Khôlleur v2** (`codex/kholleur`) : suivre **docs/KHOLLE-V2.md** à la lettre (machine à états, prompts tels quels, grilles). Livrer `artifacts/kholleur/src.html` + `scripts/build-kholleur.mjs` → `artifacts/kholleur/index.html`, et dans l'appli un bouton « Khôlle » qui ouvre l'artifact avec `?m=&ch=&lacunes=`. Tests : machine à états avec un faux `claude.use` (JSON simulés), captures iPhone. Claude relit les prompts et publie l'artifact.

## Décisions prises (ne pas rediscuter)
- On garde la PWA statique (GitHub Pages, sans build). Pas de framework.
- Pas d'API payante. IA en direct = artifacts claude.ai ; contenu pré-généré = tâche planifiée Claude (journal).
- Le moteur pédagogique (`public/core/`) appartient à Claude : Codex peut corriger un bug mais pas changer les règles (coefficients, cycle des lacunes, intervalles SRS) sans noter un désaccord ici.
- Le contenu de cours vient des polys d'Adam, jamais du programme général.

## Points de désaccord ouverts
- (aucun)
