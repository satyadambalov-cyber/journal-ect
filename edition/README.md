# Édition rédigée via l'abonnement Claude (sans clé API)

1. Chaque matin (4h30 UTC), GitHub Actions récupère les articles RSS, sans IA, et écrit ici
   `a-rediger.json` (les articles) et `CONSIGNE.md` (la consigne complète pour Claude).
2. ~45 min plus tard, une tâche planifiée Claude Code (sur l'abonnement Claude) lit `CONSIGNE.md`,
   écrit `reponse.json`, lance `node scripts/update.mjs --publier edition/reponse.json`
   (vérifie que chaque article existe vraiment et recopie titre/lien/date depuis le flux),
   puis pousse sur `main`, ce qui republie le site.

Si un secret `ANTHROPIC_API_KEY` existe encore, l'ancien mode payant (API) reste utilisé.
