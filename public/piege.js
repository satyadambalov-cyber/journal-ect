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
const MATS = { eco: "Éco", droit: "Droit", mgmt: "Mgmt" };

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
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${encodeURIComponent(`${Math.round(minutes)}|${url || "rien"}`)}`;
}
function minutesJusquA6h() {
  const n = new Date(), t = new Date(n); t.setHours(6, 0, 0, 0); if (t <= n) t.setDate(t.getDate() + 1);
  return Math.ceil((t - n) / 6e4);
}
function pausesSemaine() { const lim = Date.now() - 7 * 864e5; return store.get("pauses", []).filter((t) => t > lim); }

// ---------- rendu ----------
const S = { mode: params.get("mode") || (location.hash === "#setup" ? "setup" : "piege"), app: APPS[params.get("app")] ? params.get("app") : null };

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
    ${msg ? `<p class="hint">${esc(msg)}</p>` : ""}
    <p class="hint">Pour le couper pour de bon : app Raccourcis → Automatisation → désactive « Piège à scroll ».</p>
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
    ${kh.length ? `<div class="card"><h2>Tes khôlles</h2><table class="hist">${kh.slice(0, 8).map((k) => `<tr><td>${esc(k.d)} · ${esc(MATS[k.m] || "Tout")}</td><td>${esc(k.note)}/20</td></tr>`).join("")}</table></div>` : ""}
    <div class="card"><h2>Ce que tu rates</h2>${e.length ? e.slice(0, 12).map((x) => `<p><b>${esc(x.q)}</b><br><span class="mine">${esc(x.rep)}</span></p>`).join("") : `<p class="sub">Rien pour l'instant.</p>`}</div>`;
}

function setupView() {
  const url = location.origin + location.pathname;
  return `<div class="card"><h2>Installer le piège (10 min, une seule fois)</h2>
    <p class="sub">Il faut iOS 17 ou plus et l'app <b>Raccourcis</b> (installée d'office). Deux raccourcis + une automatisation.</p></div>
  <div class="card"><h2>1. Raccourci « ${SHORTCUT} »</h2>
    <p class="sub">C'est lui qui donne le passe de 10 min et gère les pauses.</p>
    <ol class="steps">
      <li>Raccourcis → <b>+</b> → renomme-le exactement <code>${SHORTCUT}</code>.</li>
      <li>Ajoute <b>Diviser le texte</b> : entrée = <i>Entrée du raccourci</i>, séparateur <b>Personnalisé</b> = <code>|</code>.</li>
      <li>Ajoute <b>Obtenir l'élément de la liste</b> → <b>Premier élément</b>.</li>
      <li>Ajoute <b>Ajuster la date</b> : <b>Ajouter</b> [Élément de la liste] <b>minutes</b> à <b>Date actuelle</b>.</li>
      <li>Ajoute <b>Formater la date</b> → format <b>ISO 8601</b>.</li>
      <li>Ajoute <b>Enregistrer le fichier</b> : touche « Demander où enregistrer » pour le désactiver, dossier <b>Shortcuts</b>, sous-chemin <code>ect-passe.txt</code>, active <b>Remplacer si le fichier existe</b>.</li>
      <li>Ajoute <b>Obtenir l'élément de la liste</b> → <b>Dernier élément</b> de [Texte divisé].</li>
      <li>Ajoute <b>Si</b> [Élément de la liste] <b>contient</b> <code>://</code> → dedans <b>Ouvrir les URL</b> [Élément de la liste].</li>
      <li>Réglages du raccourci (ⓘ) : active <b>Recevoir ce que l'on partage : Texte</b> si demandé.</li>
    </ol>
    <div class="btns"><button class="btn small" data-pause="1">Tester (passe d'1 min)</button></div>
    <p class="hint">Safari te demandera « Ouvrir dans Raccourcis ? » : oui. Après le test, le fichier <code>ect-passe.txt</code> doit apparaître dans Fichiers → iCloud Drive → Shortcuts.</p></div>
  <div class="card"><h2>2. Raccourci « Piège à scroll »</h2>
    <ol class="steps">
      <li>Nouveau raccourci, nom <code>Piège à scroll</code>.</li>
      <li><b>Obtenir le fichier du dossier</b> : dossier <b>Shortcuts</b>, chemin <code>ect-passe.txt</code>, <b>désactive</b> « Erreur si introuvable ».</li>
      <li><b>Obtenir les dates de l'entrée</b> [Fichier].</li>
      <li><b>Si</b> [Dates] <b>est après</b> [Date actuelle] → dedans <b>Arrêter ce raccourci</b>.</li>
      <li>Après le « Fin du si » : <b>Ouvrir les URL</b> avec cette adresse :</li>
    </ol>
    <div class="copy"><code id="u">${esc(url)}</code><button class="btn small" data-copy="u">Copier</button></div></div>
  <div class="card"><h2>3. L'automatisation</h2>
    <ol class="steps">
      <li>Raccourcis → onglet <b>Automatisation</b> → <b>+</b> → <b>App</b>.</li>
      <li>Choisis <b>TikTok, Instagram, YouTube</b> (et ce que tu veux d'autre), coche <b>Est ouverte</b>.</li>
      <li>Sélectionne <b>Exécuter immédiatement</b> et désactive « Avertir lors de l'exécution ».</li>
      <li>Action : <b>Exécuter le raccourci</b> → <code>Piège à scroll</code>.</li>
    </ol>
    <p class="hint">Teste : ouvre Insta. Tu dois tomber ici. Réponds, touche « Ouvrir Instagram » : Insta s'ouvre, et pendant 10 min le piège te lâche.</p></div>
  <div class="card"><h2>Si ça déconne</h2>
    <p>• Tu retombes sur la question en boucle : le raccourci « ${SHORTCUT} » n'enregistre pas le fichier. Vérifie le nom exact et le dossier Shortcuts.</p>
    <p>• Rien ne se passe à l'ouverture d'Insta : l'automatisation doit être en « Exécuter immédiatement ».</p>
    <p>• Boucle alors que le fichier existe : dans « ${SHORTCUT} », remplace le format ISO 8601 par <b>Personnalisé</b> <code>yyyy-MM-dd HH:mm:ss</code>.</p>
    <p>• Ton avancée du piège est stockée dans Safari, séparée de l'app Prépa ECT.</p></div>`;
}

function khMenuView() {
  const hist = store.get("kholles", []);
  return `<div class="card"><h2>🎙️ Khôlle orale</h2>
    <p class="sub">5 questions lues à voix haute. Tu réponds en dictant, le colleur relance quand il manque une notion, note sur 20 à la fin.</p>
    <div class="chips">${[["", "Tout"], ...Object.entries(MATS)].map(([k, n]) => `<button class="chip ${S.khMat === k ? "on" : ""}" data-khmat="${k}">${n}</button>`).join("")}</div>
    <div class="btns"><button class="btn primary" data-act="khgo">Lancer la khôlle</button></div>
    ${hist.length ? `<p class="hint">Dernière : ${esc(hist[0].note)}/20 (${esc(MATS[hist[0].m] || "Tout")}, ${esc(hist[0].d)})</p>` : ""}</div>`;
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
  else if (S.mode === "pause") body = entete(`<button class="btn small" data-go="piege">← Retour</button>`) + pauseView(extra);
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
      const h = store.get("kholles", []); h.unshift({ d: today(), m: KH.m, note: Math.round((pts / KH.res.length) * 40) / 2 }); store.set("kholles", h.slice(0, 40));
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
    const pool = Q.filter((q) => (!S.khMat || q.m === S.khMat) && !used.has(q.id));
    if (!pool.length) break;
    const srs = store.get("srs", {}), now = Date.now();
    const due = pool.filter((q) => srs[q.id] && srs[q.id].due <= now);
    const src = due.length && Math.random() < 0.6 ? due : pool;
    const q = src[Math.floor(Math.random() * src.length)]; used.add(q.id); list.push(q);
  }
  KH = { m: S.khMat || "", list, i: 0, res: [] };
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
  else if (d.khmat !== undefined) { S.khMat = d.khmat; render(); }
  else if (d.act === "khgo") lancerKholle();
  else if (d.pause !== undefined) {
    const v = d.pause;
    const min = v === "demain" ? minutesJusquA6h() : v === "off" ? 525600 : Number(v);
    if (min > 1) { const p = pausesSemaine(); p.push(Date.now()); store.set("pauses", p); }
    lancerRaccourci(min, "");
    render(min === 0 ? "Piège réactivé." : v === "off" ? "Piège coupé pour un an. Reviens quand tu veux." : `Pause envoyée à Raccourcis (${min} min).`);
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
