# Édition rédigée via l'abonnement Claude (sans clé API)

1. Chaque matin (4h30 UTC), GitHub Actions récupère les articles RSS, sans IA, et écrit ici
   `a-rediger.json` (les articles) et `CONSIGNE.md` (la consigne complète pour Claude).
2. vers 5h17 (heure de Paris), une tâche planifiée Claude Code (sur l'abonnement Claude) lit `CONSIGNE.md`,
   écrit `reponse.json`, lance `node scripts/update.mjs --publier edition/reponse.json`
   pour vérifier sa réponse, puis pousse `edition/reponse.json` sur une branche `claude/…`.
3. Le workflow « Publier l'édition rédigée via l'abonnement Claude » refait la vérification sur `main`
   (articles inventés supprimés, titre/lien/date recopiés du flux), commite l'édition sur `main`,
   republie le site et supprime la branche.

Si un secret `ANTHROPIC_API_KEY` existe encore, l'ancien mode payant (API) reste utilisé.
