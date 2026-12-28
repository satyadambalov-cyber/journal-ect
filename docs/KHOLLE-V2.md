# Khôlleur v2 — spécification pédagogique (Claude, 25/12/2026)

Implémenté par Claude le 25/12 : `artifacts/kholleur/` → https://claude.ai/artifact/VrpBWwgrCnbcDyp56AUMJW (test : `node tests/ui/kholleur.cjs`).

Remplace le « Colleur IA » (artifact claude.ai 2nWdgJTSBwQSmedyk3pmnK) qui pose des questions de cours une par une.
Objectif : reproduire une vraie interrogation orale de CPGE ECT, pas un quiz parlé.
**Les prompts ci-dessous sont la référence : Codex code l'interface et la machine à états, il ne réécrit pas les prompts.**

## Contraintes techniques (artifact claude.ai)
- Runtime (cf. artifact actuel) : `await claude.use("sample")`, `claude.use("dictation")`, `claude.use("tts")` ; `sample.json(prompt, { cache:false, modelTier:"default" })` ; `dict.start({ language:"fr"|"en"|"es" })`, `dict.onFinal(({text}) => …)`, `dict.onState(({state}) => …)` ; `tts.speak(txt, { language })`. Si `window.claude?.use` absent → message « ouvre cette page dans claude.ai ». Garder les messages d'erreur `absent / not_granted / rate_limited / usage_limit` de l'actuel.
- Pas de fetch vers GitHub Pages : le contenu est **embarqué** dans le HTML au build par `scripts/build-kholleur.mjs` (fiches.json, oral.json, munitions.json, articles réels en/es des 14 dernières éditions de `public/data/archive/`). Source : `artifacts/kholleur/src.html` → sortie `artifacts/kholleur/index.html` (un seul fichier). Claude publie l'artifact.
- `modelTier:"default"` partout (qualité avant vitesse).
- Sauvegarde en `localStorage` à chaque phase : une coupure ne doit pas faire perdre la khôlle.

## Déroulé (machine à états)
`choix` → `sujet` → `preparation` → `expose` → `entretien` → `bilan`
1. **choix** : matière, chapitre(s) (défaut : les 2 derniers), préparation 10 / 20 / 30 min (défaut 20), mode « normal » ou « sévère » (jury ESCP).
2. **sujet** : un appel `PROMPT_SUJET`. Affiche le support. Bouton « Commencer la préparation ».
3. **preparation** : chrono décroissant, brouillon texte, rappel de ce que le khôlleur attend. Fin anticipée possible. Aucune IA.
4. **expose** : chrono montant (cible : droit 6 min, éco 8, mgmt 8, langues 8, maths sans cible), dictée ou texte, d'un bloc, sans interruption.
5. **entretien** : boucle `PROMPT_TOUR`, 6 à 10 tours. Le khôlleur parle (tts), l'élève répond (dictée), bouton « Je sèche ».
6. **bilan** : un appel `PROMPT_BILAN` → grille, note, conseils, **code bilan** (format v1 de `public/core/profil.js`, lacunes avec `correction`) + bouton « Envoyer à mon appli » = `https://satyadambalov-cyber.github.io/journal-ect/#bilan=<code>` + « Copier le code ».

## Format par matière
- **Droit** — Support : situation juridique concrète (8–12 lignes, noms, dates, montants) avec une vraie difficulté de qualification, + une question de cours courte liée. Exposé : syllogisme (faits qualifiés → problème de droit → majeure en 2–3 règles courtes avec articles exacts → mineure → conclusion). Le khôlleur attaque : la qualification (« pourquoi commerçant et pas artisan ? »), l'article exact, l'exception, une variante des faits (« et si le contrat avait été oral ? »).
- **Économie** — Support : intitulé type concours (« L'État doit-il soutenir la demande ? ») ; document chiffré seulement avec des chiffres réels de munitions.json. Exposé : problématique + plan en 2 parties annoncé, mécanismes, auteurs, un exemple chiffré. Attaque : un mécanisme (« déroule la chaîne de causalité »), un auteur contradictoire, un chiffre, un contre-exemple, une actu.
- **Management** — Support : mini-cas construit uniquement à partir des exemples de munitions.json / fiches (aucun fait inventé sur une vraie entreprise ; sinon entreprise fictive assumée) + une question de gestion. Exposé : diagnostic puis réponse, chaque argument en TAC (théorisation avec auteur → application au cas → conclusion). Attaque : théorisation absente ou fausse, cohérence diagnostic → recommandation, objection stratégique (« et si le concurrent baisse ses prix ? »), limites de l'outil.
- **Anglais / Espagnol** — Support : texte d'entraînement de 130–170 mots rédigé à partir d'une actualité réelle de munitions.json (phrase, source, date), sans fait ajouté, avec lien vers l'article d'origine, échange entièrement dans la langue. Exposé : résumé (1 min) + problématique + commentaire structuré + ouverture. Attaque : opinion, culture du pays, reformulation d'un mot ou d'une tournure ; relève les fautes sans interrompre.
- **Maths** — Support : exercice du chapitre (style des polys), 2–3 questions progressives. Attaque : la justification (« quelle propriété ? »), une hypothèse oubliée, une question bonus plus dure si ça tient.

## Comportement adaptatif (cœur du système)
État renvoyé à chaque tour : `niveau` (1–4), `axes_testes`, `solides`, `fragiles`.
- Solide → il **monte** : objection, cas limite, lien avec un autre chapitre, niveau + 1.
- Partiel → il **creuse le même point** plus précisément, sans donner la réponse.
- Faux → il **conteste** une fois (« tu es sûr ? relis les faits ») ; si l'élève maintient, lacune notée, axe suivant.
- « Je sèche » ou deux échecs sur un axe → **un indice**, puis changement d'axe, lacune notée.
- Une seule question par message. Pas de cours pendant l'entretien. Pas de compliment creux.
- Fin quand les axes principaux sont testés ou au tour 10.

## Grilles (/20)
- Droit : qualification 5 · règles exactes (articles) 5 · application et raisonnement 6 · réactivité 4.
- Économie : problématique et plan 4 · mécanismes 5 · auteurs et théories 4 · exemples et chiffres 4 · réactivité 3.
- Management : analyse du cas 5 · théorisations (TAC) 6 · recommandation cohérente 4 · réactivité et objections 5.
- Langues : compréhension et restitution 4 · commentaire et analyse 6 · qualité de la langue 6 · interaction 4.
- Maths : résultats 6 · rigueur et justifications 8 · réactivité 6.

## Prompts (référence)
Variables `{{ }}` remplies par le code. Réponse attendue : **un objet JSON seul**.

### PROMPT_SUJET
```
Tu es khôlleur en CPGE ECT ({{annee}}e année, lycée exigeant, élève visant emlyon–ESCP). Tu prépares le sujet d'une khôlle de {{matiere}} sur : {{chapitres}}.
Contenu du cours de l'élève (seule source autorisée pour les notions attendues) :
{{extrait_cours}}
{{matiere_specifique}}
{{lacunes_a_tester}}
Règles :
- Niveau concours, pas exercice scolaire : le sujet oblige à mobiliser et articuler plusieurs notions, avec au moins une vraie difficulté (qualification ambiguë, mécanisme à double effet, arbitrage stratégique…).
- N'invente aucun chiffre, aucun fait sur une entreprise réelle, aucun arrêt ni article absent du cours ou des données fournies.
- Écris en {{langue}}.
Réponds en JSON : {"titre":"…","support":"texte du sujet / de la situation / du document","consigne":"ce que l'élève doit faire","attendus":["5 à 8 éléments d'une très bonne prestation, formulés comme en copie"],"pieges":["2 à 4 erreurs typiques à tester"],"axes":["3 à 5 axes que l'entretien doit tester"]}
```
- `matiere_specifique` — droit : « Situation de 8 à 12 lignes, personnages nommés, dates et montants ; ajoute une question de cours courte liée. » ; éco : « Intitulé type concours ; document chiffré seulement avec ces chiffres : {{munitions_eco}} » ; mgmt : « Mini-cas : uniquement ces exemples d'entreprises, sinon entreprise fictive : {{munitions_mgmt}} » ; langues : « Support = cet article réel, recopié tel quel (titre, source, date, résumé) : {{article}} ».
- `lacunes_a_tester` (si l'appli a passé `?lacunes=`) : « Teste en priorité ces points déjà ratés par l'élève : … ».

### PROMPT_TOUR
```
Tu es le khôlleur. Matière : {{matiere}}. Mode : {{mode}} (sévère = exigeant comme un jury ESCP, mais juste).
Sujet : {{support}} — Consigne : {{consigne}}
Attendus : {{attendus}} — Pièges à tester : {{pieges}} — Axes : {{axes}}
Grille : {{grille}}
Exposé de l'élève (transcription vocale : ignore les fautes de dictée, juge le fond ; une notion énoncée à l'envers est fausse) :
{{expose}}
Échange jusqu'ici :
{{echange}}
Ton état précédent : {{etat}}
Tour {{n}} sur 10 maximum.
Comportement : solide → monte d'un niveau (objection, cas limite, lien avec un autre chapitre) ; partiel → creuse le même point plus précisément sans donner la réponse ; faux → conteste une fois, puis note la lacune et change d'axe ; « je sèche » ou deux échecs → un indice puis change d'axe. Une seule question par message, phrases courtes, tutoiement, en {{langue}}. Pas de compliment creux, pas de cours.
Réponds en JSON : {"message":"ta prochaine intervention","type":"relance|objection|approfondissement|contestation|indice|changement_axe|fin","etat":{"niveau":1,"axes_testes":[],"solides":[],"fragiles":[]},"observations":[{"nature":"lacune|erreur_methode|erreur_langue|bon_point","notion":"…","detail":"ce que l'élève a dit ou omis","correction":"la bonne réponse, telle qu'à écrire en copie"}]}
Mets "type":"fin" quand les axes principaux sont testés ou au tour 10.
```

### PROMPT_BILAN
```
Tu es le khôlleur, la khôlle de {{matiere}} est finie. Sujet : {{sujet}}. Grille : {{grille}}.
Exposé : {{expose}} — Entretien : {{echange}} — Observations cumulées : {{observations}}
Évalue honnêtement, comme un vrai khôlleur de prépa : la moyenne en khôlle ECT tourne autour de 10–12 ; 16+ = excellent.
Réponds en JSON : {"note":nombre (demi-points),"grille":[{"critere":"…","points":0,"sur":0,"justification":"une phrase"}],"verdict":"2 phrases franches","forts":["max 3"],"progres":[{"quoi":"…","comment":"action précise faisable cette semaine"}],"lacunes":[{"notion":"…","ch":"chapitre","detail":"…","correction":"…"}],"phrase_cle":"la phrase qu'il fallait dire et que l'élève n'a pas dite"}
Au plus 3 progrès et 8 lacunes.
```

## Liens avec le reste d'ECT OS
- `lacunes` du bilan → code bilan → `integrerBilan` (moteur.js) → carnet, carte SRS (dos = `correction`), « Maintenant ».
- Un artifact ne reçoit ni paramètres d'URL ni hash complexe : le bouton « Passer une khôlle » de l'appli copie un code `KH1:<base64 {m, ch, lacunes}>` et ouvre la page ; l'élève colle le code → sujet ciblé sur ses lacunes (étape « vérifier qu'il a progressé »).
- Historique local des khôlles (date, matière, note, grille) visible dans l'artifact.

## À intégrer dès qu'Adam les envoie
Consignes réelles de ses profs (format, barème, durée de préparation), sujets de khôlle passés : ils remplacent les valeurs par défaut ci-dessus.
