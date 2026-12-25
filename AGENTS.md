# AGENTS.md — ECT OS (dépôt journal-ect)

Claude et Codex travaillent ici. **Lire `HANDOFF.md` avant de commencer, le mettre à jour en finissant.**
Claude = chef de projet, architecte, validation pédagogique. Codex = interfaces, implémentation, responsive, tests, bugs.
Feuille de route : `docs/ROADMAP.md`.

## Le projet
PWA installable sur iPhone d'Adam, élève de CPGE ECT1 (vise emlyon → ESCP). Servie par GitHub Pages depuis `public/`
à chaque push sur `main`. Aucun build : HTML + CSS + modules ES natifs. Tout tourne hors ligne, données perso en
`localStorage` (préfixe `ect:`, via `store` dans `public/app.js`).

## Fichiers
- `public/app.js` : appli (4 onglets : Aujourd'hui, Chapitres, Actu, Moi). `public/styles.css`, `public/index.html`, `public/sw.js` (service worker : **incrémenter la version du cache** à chaque changement de fichier servi).
- `public/core/` : moteur pur, testé (pas de DOM, pas de stockage) : `srs.js` (répétition espacée), `profil.js` (lacunes, maîtrise, code bilan), `priorite.js` (« Que travailler maintenant ? »). L'UI appelle le moteur, jamais l'inverse.
- `public/machine.js` : exos de maths générés et corrigés par le code. `public/piege.js` + `piege.html` : colleur oral hors ligne + piège à scroll.
- `public/data/*.json` : contenu pédagogique (fiches, oral, cartes, chapitres, munitions, planning). **Écrit par Claude à partir des polys d'Adam : ne pas inventer de contenu de cours.**
- `scripts/update.mjs` + `edition/` + `.github/workflows/` : édition quotidienne du journal. **Ne pas toucher** sans tâche explicite (un robot commite sur `main` chaque matin).

## Commandes
- Tests : `npm test` (node ≥ 20, aucune dépendance).
- Servir en local : `npx serve public` ou `python3 -m http.server -d public 8080`.
- Rendu : capturer iPhone 15 (393×852, Playwright `devices["iPhone 15"]`) **et** bureau 1440×900, clair et sombre.

## Règles
- Une branche par agent : `codex/<sujet>` ou `claude/<sujet>`. Jamais de push sur `main` : PR, Adam fusionne.
- Aucune API payante, aucune clé, aucun compte tiers. L'IA « en direct » ne vit que dans les artifacts claude.ai (abonnement d'Adam) ; l'appli échange avec eux par le code bilan (`profil.js`).
- Ne pas supprimer une fonction qui marche sans le noter dans HANDOFF.md.
- Design : voir `docs/ROADMAP.md` § Direction artistique. Pas d'emoji décoratif, pas de dégradé, pas de pile de cartes.
- Français partout dans l'UI et les commentaires.
