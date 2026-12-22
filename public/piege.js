// Piège à scroll : une question de cours avant TikTok / Insta / YouTube.
// Tout tourne sur le téléphone : aucune API, aucun compte. La correction est tolérante
// (accents, pluriels, fautes de dictée), mais c'est toi qui as le dernier mot.
"use strict";

const $app = document.getElementById("app");
const params = new URLSearchParams(location.search);
const SHORTCUT = "ECT Passe";
const PASS_MIN = 10; // minutes de tranquillité après une question
const APPS = {
  instagram: { n: "Instagram", u: "instagram://app" },
  tiktok: { n: "TikTok", u: "snssdk1233://" },
  youtube: { n: "YouTube", u: "youtube://" },
};
const MATS = { eco: "Éco", droit: "Droit", mgmt: "Mgmt", maths: "Maths" };
const CHAP = {
  "eco|Intro": "Qu'est-ce que l'éco ?", "eco|T1 C1": "Créer de la richesse", "eco|T1 C2": "Système productif", "eco|T1 C3": "Relations entre agents", "eco|T2 C1": "Marché et capitalisme",
  "droit|T1 C1": "Droit et entreprise", "droit|T1 C2": "Sources du droit", "droit|T1 C3": "Justice et preuve", "droit|T2 C1": "Libertés économiques", "droit|T2 C2": "Comment entreprendre",
  "mgmt|C1": "Cadre stratégique", "mgmt|C2": "RSE et gouvernance", "mgmt|C3": "Diagnostic externe", "mgmt|C4": "Diagnostic interne", "mgmt|C5": "Stratégies globales", "mgmt|C6": "Stratégies génériques", "mgmt|C7": "Modalités de croissance",
  "maths|C5": "Modéliser et dénombrer", "maths|C6": "Probabilités finies", "maths|C7": "Fonctions réelles", "maths|C8": "Limites",
};
const chKey = (q) => q.m + "|" + q.ch;

// ---------- stockage local (protégé : marche aussi en navigation privée) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem("piege:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("piege:" + k, JSON.stringify(v)); } catch { /* rien */ } },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date().toISOString().slice(0, 10);

// ---------- correction tolérante ----------
const STOP = new Set("le la les l de des du d un une et ou a au aux en par pour sur dans que qui est sont son sa ses ce cet cette il elle on se ne y".split(" "));
function norm(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/(\d)[\s.](?=\d{3}\b)/g, "$1") // « 1 500 » = « 1500 »
    .replace(/['’`\-–]/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
function lev(a, b) {
  const m = a.length, n = b.length; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function tokMatch(t, w) {
  if (t === w) return true;
  if (/\d/.test(t) || t.length <= 3) return false; // chiffres et mots courts : exacts
  const min = Math.min(t.length, w.length);
  let p = 0; while (p < min && t[p] === w[p]) p++;
  if (p >= 5 && p >= min - 2) return true; // même racine : rationalité / rationalite / rationalités
  const tol = t.length <= 5 ? 1 : t.length <= 8 ? 2 : 3;
  return Math.abs(t.length - w.length) <= tol && lev(t, w) <= tol; // fautes de dictée
}
function phraseHit(phrase, words) {
  const toks = norm(phrase).split(" ").filter((x) => x && !STOP.has(x));
  return toks.length > 0 && toks.every((t) => words.some((w) => tokMatch(t, w)));
}
function corrige(q, answer) {
  const words = norm(answer).split(" ").filter(Boolean);
  const hits = q.n.map((alts) => alts.some((p) => phraseHit(p, words)));
  const ratio = hits.filter(Boolean).length / q.n.length;
  return { hits, ratio, sugg: ratio >= 0.75 ? "juste" : ratio >= 0.4 ? "moitie" : "faux" };
}

// ---------- répétition espacée (Leitner) ----------
const INTV = [0, 1, 3, 7, 16, 35]; // jours
let Q = [];
function choisir(mat) {
  const srs = store.get("srs", {}), last = store.get("last", null), now = Date.now();
  const pool = Q.filter((q) => (!mat || q.m === mat) && q.id !== last);
  const dues = pool.filter((q) => srs[q.id] && srs[q.id].due <= now).sort((a, b) => srs[a.id].due - srs[b.id].due);
  if (dues.length) return dues[0];
  const fresh = pool.filter((q) => !srs[q.id]);
  if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
  return pool.sort((a, b) => srs[a.id].due - srs[b.id].due)[0] || Q[0];
}
function noter(q, g, answer) {
  const srs = store.get("srs", {}), now = Date.now();
  const s = srs[q.id] || { b: 0, n: 0, ok: 0 };
  s.n++;
  if (g === "juste") { s.b = Math.min(s.b + 1, INTV.length - 1); s.ok++; s.due = now + INTV[s.b] * 864e5; }
  else if (g === "moitie") { s.due = now + 864e5; }
  else { s.b = 0; s.due = now + 10 * 6e4; } // ratée : elle revient dans 10 min
  srs[q.id] = s; store.set("srs", srs); store.set("last", q.id);
  const d = store.get("jour", {}); if (d.d !== today()) { d.d = today(); d.n = 0; d.ok = 0; }
  d.n++; if (g !== "faux") d.ok++; store.set("jour", d);
  if (g !== "juste") {
    const e = store.get("erreurs", []);
    e.unshift({ id: q.id, d: today(), q: q.q, toi: (answer || "").slice(0, 300), rep: q.rep, g });
    store.set("erreurs", e.slice(0, 80));
  }
}

// ---------- voix (lecture des questions, gratuite, voix de l'iPhone) ----------
function lire(txt) {
  try {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt); u.lang = "fr-FR"; u.rate = 1.02;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.startsWith("fr")); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { /* pas de voix : tant pis */ }
}

// ---------- Raccourcis : passe et pauses ----------
function lancerRaccourci(minutes, url) {
  // x-callback-url : Raccourcis exécute « ECT Passe » avec le nombre de minutes, puis ouvre x-success
  const err = `${location.origin}${location.pathname}?mode=setup&test=err`;
  location.href = `shortcuts://x-callback-url/run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${Math.round(minutes)}&x-success=${encodeURIComponent(url)}&x-error=${encodeURIComponent(err)}`;
}
function minutesJusquA6h() {
  const n = new Date(), t = new Date(n); t.setHours(6, 0, 0, 0); if (t <= n) t.setDate(t.getDate() + 1);
  return Math.ceil((t - n) / 6e4);
}
function pausesSemaine() { const lim = Date.now() - 7 * 864e5; return store.get("pauses", []).filter((t) => t > lim); }

// ---------- rendu ----------
const S = { mode: params.get("mode") || (location.hash === "#setup" ? "setup" : "piege"), app: APPS[params.get("app")] ? params.get("app") : null,
  khMat: store.get("khMat", ""), khCh: store.get("khCh", []) };
function chapitres() { const out = []; for (const q of Q) { const k = chKey(q); if ((!S.khMat || q.m === S.khMat) && !out.includes(k)) out.push(k); } return out; }
function poolKholle() { const sel = S.khCh.filter((k) => chapitres().includes(k)); return Q.filter((q) => (!S.khMat || q.m === S.khMat) && (!sel.length || sel.includes(chKey(q)))); }
function libelleKholle() { const sel = S.khCh.filter((k) => chapitres().includes(k)); return sel.length ? sel.map((k) => `${MATS[k.split("|")[0]]} ${k.split("|")[1]}`).join(", ") : (MATS[S.khMat] || "Tout") ; }

function entete(right) {
  const j = store.get("jour", {}); const n = j.d === today() ? j.ok : 0;
  return `<div class="top"><div class="brand">🪤 Piège à scroll <span>· Prépa ECT</span></div>${right ?? `<span class="pill">✅ ${n} aujourd'hui</span>`}</div>`;
}
function foot() {
  return `<div class="foot"><button data-go="pause">⏸ Pause</button><button data-go="kholle">🎙️ Khôlle</button><button data-go="stats">📊 Stats</button><button data-go="setup">⚙️ Installer</button></div>`;
}
function matTag(q) { return `<span class="mat ${q.m}">${MATS[q.m]}</span><span class="ch">${esc(q.ch)}</span>`; }

function questionView(c) {
  const q = c.q, relance = c.relance;
  return `<div class="card">
    <div class="qrow"><div>${matTag(q)}<div class="q">${esc(q.q)}</div></div><button class="icon" data-act="lire" aria-label="Lire la question à voix haute">🔊</button></div>
    ${c.answers.length ? `<p class="mine">${esc(c.answers.join("\n"))}</p>` : ""}
    ${relance ? `<div class="bubble"><b>Le colleur relance</b>${esc(relance)}</div>` : ""}
    <textarea id="rep" placeholder="${relance ? "Complète…" : "Réponds comme à l'oral…"}" autocomplete="off" autocapitalize="sentences"></textarea>
    <p class="hint">Touche 🎙️ sur le clavier pour dicter. Pas besoin d'être parfait : ce sont les notions qui comptent.</p>
    <div class="btns"><button class="btn primary" data-act="valider">Valider</button><button class="btn" data-act="seche">${relance ? "Je sèche" : "Je sais pas"}</button></div>
  </div>`;
}

function correctionView(c) {
  const q = c.q, r = c.res;
  const sugg = r.sugg;
  return `<div class="card">
    ${matTag(q)}<div class="q" style="font-size:19px">${esc(q.q)}</div>
    <div class="label">Notions attendues</div>
    <ul class="notions">${q.n.map((alts, i) => `<li class="${r.hits[i] ? "ok" : "ko"}">${r.hits[i] ? "✓" : "✗"} ${esc(alts[0])}</li>`).join("")}</ul>
    <div class="label">Ce qu'il fallait dire</div><p class="rep">${esc(q.rep)}</p>
    ${c.answers.join("").trim() ? `<div class="label">Toi</div><p class="mine">${esc(c.answers.join("\n"))}</p>` : ""}
    <div class="label">Verdict : à toi de juger, honnêtement</div>
    <div class="btns">
      <button class="btn good ${sugg === "juste" ? "sugg" : ""}" data-g="juste">Juste</button>
      <button class="btn mid ${sugg === "moitie" ? "sugg" : ""}" data-g="moitie">À moitié</button>
      <button class="btn bad ${sugg === "faux" ? "sugg" : ""}" data-g="faux">Faux</button>
    </div>
    <p class="hint">Encadré = ce que la correction automatique propose (${Math.round(r.ratio * 100)} % des notions trouvées). Elle ne comprend pas les négations : relis-toi.</p>
  </div>`;
}

function passeView(g, wait) {
  const apps = S.app ? [S.app, ...Object.keys(APPS).filter((k) => k !== S.app)] : Object.keys(APPS);
  const titre = g === "juste" ? "Propre. 👊" : g === "moitie" ? "Passable. Elle reviendra demain." : "Raté. Elle revient dans 10 min.";
  return `<div class="card">
    <p class="verdict">${titre}</p>
    <p class="sub">${wait > 0 ? `Relis la correction… ${wait} s` : `T'as ${PASS_MIN} min de scroll. Ou tu retournes bosser, c'est toi qui vois.`}</p>
    <div class="apps">
      ${apps.map((k, i) => `<button class="btn ${i === 0 ? "primary" : ""}" data-open="${k}" ${wait > 0 ? "disabled" : ""}>Ouvrir ${APPS[k].n} · ${PASS_MIN} min</button>`).join("")}
      <button class="btn" data-act="encore">Encore une question 💪</button>
    </div>
  </div>`;
}

function confirmPause() {
  const ok = params.get("ok"); if (ok == null) return "";
  return ok === "0" ? "✓ Piège réactivé." : ok === "off" ? "✓ Piège coupé. Reviens quand tu veux." : ok === "demain" ? "✓ Pause jusqu'à demain 6 h." : `✓ Pause de ${ok} min activée.`;
}
function pauseView(msg) {
  const p = pausesSemaine().length;
  return `<div class="card">
    <h2>Mettre le piège en pause</h2>
    <p class="sub">Pendant une pause, TikTok, Insta et YouTube s'ouvrent normalement.</p>
    <div class="btns">
      <button class="btn small" data-pause="15">15 min</button>
      <button class="btn small" data-pause="60">1 h</button>
      <button class="btn small" data-pause="180">3 h</button>
      <button class="btn small" data-pause="demain">Jusqu'à demain 6 h</button>
      <button class="btn small bad" data-pause="off">Off</button>
    </div>
    <div class="btns"><button class="btn good" data-pause="0">Réactiver le piège maintenant</button></div>
    <p class="${p >= 4 ? "warn" : "hint"}">${p === 0 ? "Aucune pause cette semaine. Respect." : `${p} pause${p > 1 ? "s" : ""} ces 7 derniers jours.${p >= 4 ? " Tu sais très bien ce que tu fais là." : ""}`}</p>
    ${msg ? `<p class="okmsg">${esc(msg)}</p>` : ""}
    <p class="hint">Pour le couper pour de bon : app Raccourcis → onglet Automatisation → désactive l\'automatisation Instagram/TikTok/YouTube.</p>
  </div>`;
}

function statsView() {
  const srs = store.get("srs", {}), e = store.get("erreurs", []);
  const vus = Object.keys(srs).length, maitr = Object.values(srs).filter((s) => s.b >= 3).length;
  const kh = store.get("kholles", []);
  const parMat = Object.keys(MATS).map((m) => {
    const qs = Q.filter((q) => q.m === m), ok = qs.filter((q) => (srs[q.id]?.b || 0) >= 2).length;
    return `<tr><td>${MATS[m]}</td><td>${ok}/${qs.length} acquises</td></tr>`;
  }).join("");
  return `<div class="card"><h2>Où t'en es</h2>
    <p class="sub">${vus}/${Q.length} questions vues · ${maitr} bien ancrées</p>
    <div class="bar"><i style="width:${Q.length ? (maitr / Q.length) * 100 : 0}%"></i></div>
    <table class="hist">${parMat}</table></div>
    ${kh.length ? `<div class="card"><h2>Tes khôlles</h2><table class="hist">${kh.slice(0, 8).map((k) => `<tr><td>${esc(k.d)} · ${esc(k.lib || MATS[k.m] || "Tout")}</td><td>${esc(k.note)}/20</td></tr>`).join("")}</table></div>` : ""}
    <div class="card"><h2>Ce que tu rates</h2>${e.length ? e.slice(0, 12).map((x) => `<p><b>${esc(x.q)}</b><br><span class="mine">${esc(x.rep)}</span></p>`).join("") : `<p class="sub">Rien pour l'instant.</p>`}</div>`;
}

function setupView() {
  const url = location.origin + location.pathname;
  const A = (t) => `<span class="act">${t}</span>`;
  const testOk = params.get("test") === "ok";
  const testErr = params.get("test") === "err";
  return `${testOk ? `<div class="card ok"><h2>✓ Le raccourci marche</h2><p class="sub">Le passe est bien enregistré. Passe à l'étape 2.</p></div>` : ""}${testErr ? `<div class="card ko"><h2>✗ Le raccourci a planté</h2><p class="sub">Raccourcis a renvoyé une erreur. Vérifie l'étape 1 action par action, surtout « Entrée du raccourci » et la feuille de partage.</p></div>` : ""}
  <div class="card"><h2>Installer le piège</h2>
    <p class="sub">Une seule fois, environ 5 minutes. Il faut iOS 17 ou plus. Garde cette page ouverte et fais les étapes dans l'app <b>Raccourcis</b> à côté.</p>
    <p class="sub">Les mots <b>en gras</b> sont ce qu'il faut taper dans la barre de recherche des actions, puis toucher.</p></div>

  <div class="card"><h2>Étape 1 · Le raccourci (2 min)</h2>
    <ol class="steps">
      <li>Ouvre <b>Raccourcis</b> → onglet <b>Raccourcis</b> → <b>+</b> en haut à droite.</li>
      <li>Touche le nom en haut (« Nouveau raccourci ») → <b>Renommer</b> → tape exactement :
        <div class="copy"><code id="nom">${SHORTCUT}</code><button class="btn small" data-copy="nom">Copier</button></div></li>
      <li>Ajoute ces 3 actions <b>dans cet ordre</b> :
        <ol class="acts">
          <li>${A("Ajuster la date")}<br>Elle se lit « Ajouter 0 jours à Date ». Touche <b>0</b> → choisis la variable <b>Entrée du raccourci</b>. Touche « jours » → <b>minutes</b>. Touche « Date » → <b>Date actuelle</b>.</li>
          <li>${A("Formater la date")}<br>Touche la flèche › → Format de date : <b>Personnalisé</b> → Formater la chaîne : <code>yyyy-MM-dd HH:mm:ss</code></li>
          <li>${A("Enregistrer le fichier")}<br>Il doit dire « Enregistrer <b>Date formatée</b> dans <b>Shortcuts</b> ». Touche la flèche › : <b>désactive</b> « Demander où enregistrer », Sous-chemin : <code>ect-passe.txt</code>, <b>active</b> « Écraser si un fichier existe ».</li>
        </ol></li>
      <li>En bas, touche <b>ⓘ</b> → active <b>Afficher dans la feuille de partage</b> → OK. (Sinon le raccourci ne reçoit rien de Safari.)</li>
      <li>Touche <b>OK</b>.</li>
    </ol>
    <p class="sub">Teste-le :</p>
    <div class="btns"><button class="btn primary" data-pause="test">Tester le raccourci</button></div>
    <p class="hint">Safari demande « Ouvrir dans Raccourcis ? » → <b>Ouvrir</b>. Si Raccourcis demande une autorisation (fichiers, Safari) → <b>Toujours autoriser</b>. Tu dois revenir ici avec « ✓ Le raccourci marche » en haut.</p></div>

  <div class="card"><h2>Étape 2 · L'automatisation (3 min)</h2>
    <ol class="steps">
      <li>Raccourcis → onglet <b>Automatisation</b> → <b>+</b> → <b>App</b>.</li>
      <li><b>Choisir</b> → coche <b>Instagram, TikTok, YouTube</b> (et ce que tu veux d'autre) → <b>OK</b>. Laisse « Est ouverte » coché.</li>
      <li>Coche <b>Exécuter immédiatement</b> (pas « Après confirmation »), désactive « Avertir lors de l'exécution » → <b>Suivant</b> → <b>Nouvelle automatisation vide</b>.</li>
      <li>Ajoute ces 4 actions dans l'ordre :
        <ol class="acts">
          <li>${A("Obtenir le fichier du dossier")}<br>Touche « Dossier » → <b>Shortcuts</b>. Touche la flèche ▸ : chemin <code>ect-passe.txt</code>, <b>désactive</b> « Erreur si introuvable ».</li>
          <li>${A("Obtenir les dates de l'entrée")}<br>Il prend tout seul <b>Fichier</b>.</li>
          <li>${A("Si")}<br>Touche « Condition » → <b>est après</b>. Touche « Date » → choisis <b>Date actuelle</b>. Tu as maintenant un bloc <b>Si / Sinon / Fin du si</b>.</li>
          <li>${A("Ouvrir les URL")}<br>Touche « URL » et colle cette adresse :
            <div class="copy"><code id="u">${esc(url)}</code><button class="btn small" data-copy="u">Copier</button></div>
            Puis <b>le seul déplacement</b> : appuie longuement sur « Ouvrir les URL » et fais-le glisser <b>sous « Sinon »</b>, au-dessus de « Fin du si ».</li>
        </ol></li>
      <li>Touche <b>OK</b>. C'est fini.</li>
    </ol>
    <p class="hint">Le bloc doit se lire : <i>Si [Dates] est après [Date actuelle] · Sinon · Ouvrir [l'adresse] · Fin du si</i>. Autrement dit : passe encore valable, rien ne se passe ; sinon, question.</p></div>

  <div class="card"><h2>Étape 3 · Test final</h2>
    <p>Ouvre Insta. Tu dois tomber sur une question. Réponds, touche « Ouvrir Instagram · 10 min » → Insta s'ouvre et te laisse tranquille 10 min.</p></div>

  <div class="card"><h2>Si ça déconne</h2>
    <p>• <b>Le test n'affiche pas « ✓ »</b> : le nom du raccourci doit être exactement <code>${SHORTCUT}</code>, avec la majuscule et l'espace.</p>
    <p>• <b>Rien ne se passe en ouvrant Insta</b> : l'automatisation doit être en « Exécuter immédiatement ». Vérifie aussi qu'elle est activée (interrupteur dans la liste).</p>
    <p>• <b>Tu retombes sur la question en boucle</b> : vérifie que « Ouvrir les URL » est bien sous <b>Sinon</b> et pas sous « Si ». Si c'est bon, envoie-moi une capture du raccourci.</p>
    <p>• <b>Pour le couper</b> : bouton ⏸ Pause dans le piège, ou l'interrupteur de l'automatisation.</p></div>`;
}

function khMenuView() {
  const hist = store.get("kholles", []);
  const chs = chapitres(), n = poolKholle().length;
  return `<div class="card"><h2>🎙️ Colleur ECT</h2>
    <p class="sub">5 questions lues à voix haute. Tu réponds en dictant, le colleur relance quand il manque une notion, note sur 20 à la fin.</p>
    <div class="label">Matière</div>
    <div class="chips">${[["", "Tout"], ...Object.entries(MATS)].map(([k, n]) => `<button class="chip ${S.khMat === k ? "on" : ""}" data-khmat="${k}">${n}</button>`).join("")}</div>
    <div class="label">Chapitres ${S.khCh.some((k) => chs.includes(k)) ? "" : "· tous"}</div>
    <div class="chips">${chs.map((k) => { const [m, ch] = k.split("|"); return `<button class="chip ${S.khCh.includes(k) ? "on" : ""}" data-khch="${esc(k)}">${S.khMat ? "" : MATS[m] + " "}${esc(ch)} <small>· ${esc(CHAP[k] || "")}</small></button>`; }).join("")}</div>
    <p class="hint">Touche un ou plusieurs chapitres. Aucun touché = tout le programme de la matière. ${n} question${n > 1 ? "s" : ""} disponible${n > 1 ? "s" : ""}.</p>
    <div class="btns"><button class="btn primary" data-act="khgo" ${n ? "" : "disabled"}>Lancer la khôlle${n && n < 5 ? ` (${n} questions)` : ""}</button></div>
    ${hist.length ? `<p class="hint">Dernière : ${esc(hist[0].note)}/20 (${esc(hist[0].lib || MATS[hist[0].m] || "Tout")}, ${esc(hist[0].d)})</p>` : ""}</div>`;
}

function khFinView(k) {
  const pts = k.res.reduce((a, r) => a + (r.g === "juste" ? 1 : r.g === "moitie" ? 0.5 : 0), 0);
  const note = Math.round((pts / k.res.length) * 20 * 2) / 2;
  return `<div class="card"><p class="verdict">${note}/20</p>
    <p class="sub">${note >= 14 ? "Solide. Le jour J, pareil." : note >= 10 ? "Correct, mais tu laisses des points." : "Faut reprendre les fiches, là."}</p>
    <table class="hist">${k.res.map((r) => `<tr><td>${esc(r.q.q)}</td><td>${r.g === "juste" ? "✅" : r.g === "moitie" ? "🟠" : "❌"}</td></tr>`).join("")}</table>
    <div class="btns"><button class="btn primary" data-act="khgo">Une autre</button><button class="btn" data-go="piege">Fermer</button></div></div>`;
}

// ---------- état et actions ----------
let C = null;      // question en cours { q, answers, relance, used, res }
let KH = null;     // khôlle en cours { m, list, i, res }
let timer = null;

function nouvelleQuestion(mat) { C = { q: choisir(mat), answers: [], relance: null, used: 0, res: null }; }
function maxRelances() { return S.mode === "kholle" ? 2 : 1; }

function render(extra) {
  clearInterval(timer);
  let body = "";
  if (S.mode === "setup") body = entete(`<button class="btn small" data-go="piege">← Retour</button>`) + setupView();
  else if (S.mode === "pause") body = entete(`<button class="btn small" data-go="piege">← Retour</button>`) + pauseView(extra ?? confirmPause());
  else if (S.mode === "stats") body = entete(`<button class="btn small" data-go="piege">← Retour</button>`) + statsView();
  else if (S.mode === "kholle") {
    const right = KH && KH.i < KH.list.length ? `<span class="pill">${KH.i + 1}/${KH.list.length}</span>` : `<button class="btn small" data-go="piege">← Retour</button>`;
    if (!KH) body = entete(right) + khMenuView();
    else if (KH.i >= KH.list.length) body = entete(right) + khFinView(KH);
    else body = entete(right) + (C.res ? correctionView(C) : questionView(C));
  } else {
    if (!C) nouvelleQuestion();
    body = entete() + (C.passe ? passeView(C.passe.g, C.passe.wait) : C.res ? correctionView(C) : questionView(C)) + foot();
  }
  $app.innerHTML = body;
  const ta = document.getElementById("rep");
  if (ta && S.mode === "kholle") ta.focus();
}

function valider(seche) {
  const ta = document.getElementById("rep");
  const txt = seche ? "" : (ta?.value || "").trim();
  if (!seche && !txt) { ta?.focus(); return; }
  if (txt) C.answers.push(txt);
  const res = corrige(C.q, C.answers.join(" "));
  // le colleur relance sur une notion manquante qui a une relance prévue
  if (!seche && C.used < maxRelances() && res.ratio > 0 && res.ratio < 1) {
    const rel = (C.q.r || []).find(([i, txtR]) => !res.hits[i] && txtR !== C.relance);
    if (rel) { C.used++; C.relance = rel[1]; render(); if (S.mode === "kholle") lire(rel[1]); return; }
  }
  C.res = res; render();
}

function juger(g) {
  noter(C.q, g, C.answers.join("\n"));
  if (S.mode === "kholle") {
    KH.res.push({ q: C.q, g }); KH.i++;
    if (KH.i >= KH.list.length) {
      const pts = KH.res.reduce((a, r) => a + (r.g === "juste" ? 1 : r.g === "moitie" ? 0.5 : 0), 0);
      const h = store.get("kholles", []); h.unshift({ d: today(), m: KH.m, lib: KH.lib, note: Math.round((pts / KH.res.length) * 40) / 2 }); store.set("kholles", h.slice(0, 40));
    } else { C = { q: KH.list[KH.i], answers: [], relance: null, used: 0, res: null }; }
    render(); if (KH.i < KH.list.length) lire(C.q.q); return;
  }
  C.passe = { g, wait: g === "faux" ? 8 : 0 };
  if (g === "faux") { C.res = C.res; render(); timer = setInterval(() => { C.passe.wait--; if (C.passe.wait <= 0) clearInterval(timer); $app.querySelector(".sub").textContent = C.passe.wait > 0 ? `Relis la correction… ${C.passe.wait} s` : `T'as ${PASS_MIN} min de scroll. Ou tu retournes bosser, c'est toi qui vois.`; $app.querySelectorAll("[data-open]").forEach((b) => (b.disabled = C.passe.wait > 0)); }, 1000); }
  else render();
}

function lancerKholle() {
  const list = []; const used = new Set();
  for (let i = 0; i < 5; i++) {
    const pool = poolKholle().filter((q) => !used.has(q.id));
    if (!pool.length) break;
    const srs = store.get("srs", {}), now = Date.now();
    const due = pool.filter((q) => srs[q.id] && srs[q.id].due <= now);
    const src = due.length && Math.random() < 0.6 ? due : pool;
    const q = src[Math.floor(Math.random() * src.length)]; used.add(q.id); list.push(q);
  }
  if (!list.length) return;
  KH = { m: S.khMat || "", lib: libelleKholle(), list, i: 0, res: [] };
  C = { q: list[0], answers: [], relance: null, used: 0, res: null };
  render(); lire(C.q.q);
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.act === "valider") valider(false);
  else if (d.act === "seche") valider(true);
  else if (d.act === "lire") lire(C?.relance ? C.relance : C?.q.q);
  else if (d.g) juger(d.g);
  else if (d.act === "encore") { nouvelleQuestion(); render(); }
  else if (d.open) { lancerRaccourci(PASS_MIN, APPS[d.open].u); }
  else if (d.go) { S.mode = d.go; if (d.go === "kholle") KH = null; if (d.go === "piege" && (!C || C.passe || KH)) { KH = null; nouvelleQuestion(); } history.replaceState(null, "", location.pathname + (d.go === "piege" ? (S.app ? `?app=${S.app}` : "") : `?mode=${d.go}`)); render(); scrollTo(0, 0); }
  else if (d.khmat !== undefined) { S.khMat = d.khmat; S.khCh = []; store.set("khMat", S.khMat); store.set("khCh", S.khCh); render(); }
  else if (d.khch) { const k = d.khch; S.khCh = S.khCh.includes(k) ? S.khCh.filter((x) => x !== k) : [...S.khCh, k]; store.set("khCh", S.khCh); render(); }
  else if (d.act === "khgo") lancerKholle();
  else if (d.pause !== undefined) {
    const v = d.pause;
    const min = v === "demain" ? minutesJusquA6h() : v === "off" ? 525600 : Number(v);
    if (v === "test") { lancerRaccourci(0, `${location.origin}${location.pathname}?mode=setup&test=ok`); return; }
    if (min > 1) { const p = pausesSemaine(); p.push(Date.now()); store.set("pauses", p); }
    lancerRaccourci(min, `${location.origin}${location.pathname}?mode=pause&ok=${encodeURIComponent(v)}`);
  } else if (d.copy) {
    const t = document.getElementById(d.copy)?.textContent || "";
    navigator.clipboard?.writeText(t).then(() => { b.textContent = "Copié ✓"; }, () => { b.textContent = "Copie impossible"; });
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && document.getElementById("rep")) valider(false);
});

// ---------- démarrage ----------
fetch("data/oral.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => {
  Q = d.questions || [];
  render();
}).catch(() => {
  $app.innerHTML = entete("") + `<div class="card"><h2>Pas de connexion</h2><p class="sub">Impossible de charger les questions. Ouvre l'app une fois avec du réseau.</p>${foot()}</div>`;
});

// exposé pour les tests
window.__piege = { corrige, norm, choisir };
