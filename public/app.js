import { actualiserCarnet, cartesDuCarnet, formats, noterLacune, typeCarte } from "./memoire.js";
import { integrerBilan, lireBilan } from "./moteur.js";
import { avancerLacune, cleNotion, maitriseChapitre, COEF } from "./core/profil.js";
import { depuisLeitner, file, grade, maitrise } from "./core/srs.js";
import { quoiMaintenant } from "./core/priorite.js";
// ============ Prépa ECT — application ============
import { mxInit, mxView, mxClick, mxSubmit, mxAfter, mxJour, mxDraft } from "./machine.js";
const $ = (s) => document.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const RUB = {
  eco: { nom: "Économie & finance", court: "Éco", c: "var(--eco)" },
  droit: { nom: "Droit", court: "Droit", c: "var(--droit)" },
  mgmt: { nom: "Management", court: "Mgmt", c: "var(--mgmt)" },
  monde: { nom: "International", court: "Monde", c: "var(--monde)" },
};
const MAT = { eco: "Éco", droit: "Droit", mgmt: "Mgmt", maths: "Maths" };
const ACTU = ["eco", "droit", "mgmt"];            // la géopolitique (« monde ») n'est plus affichée
const strip = (s = "") => String(s).replace(/<br\s*\/?>|<\/p>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
const fmtDate = (iso, opts = { day: "numeric", month: "short" }) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", opts) : "";
const fmtHour = (iso) => iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const today = () => new Date().toLocaleDateString("sv-SE"); // AAAA-MM-JJ, heure locale
const addDays = (n, from) => { const d = from ? new Date(from + "T12:00") : new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const daysUntil = (iso) => Math.round((new Date(iso + "T12:00") - new Date(today() + "T12:00")) / 864e5);

// ---------- stockage local (progression) ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("ect:" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("ect:" + k, JSON.stringify(v)); if (k === "erreurs") synchroniserProfil(v); } catch {} },
};
const TABS = ["auj", "chap", "actu", "moi"];
let state = {
  ed: null, tab: TABS.includes(store.get("tab")) ? store.get("tab") : ["reviser", "langues"].includes(store.get("tab")) ? "chap" : "auj",
  sub: { actu: "jour", reviser: "kholle", chap: "", langues: "vocab", moi: "tdb", ...store.get("subs", {}) },
  chapMat: store.get("chapMat", "eco"), chapOpen: null,
  answers: store.get("answers", {}),   // { "2026-11-11": { 0: 2, 1: 0 } }
  read: store.get("read", {}),
  stats: store.get("stats", { streak: 0, best: 0 }),
  lang: store.get("lang", "en"),
  shown: {},                           // corrigés affichés
};
// anciennes rubriques retirées -> on retombe sur une rubrique existante
if (!["jour", "exemples"].includes(state.sub.actu)) state.sub.actu = "jour";
if (!["", "kholle", "erreurs", "theo", "articles"].includes(state.sub.chap)) state.sub.chap = "";
if (!["vocab", "trous", "pieges", "mun"].includes(state.sub.langues)) state.sub.langues = "vocab";
const actif = () => { const a = store.get("actif", {}); a[today()] = true; store.set("actif", a); };
mxInit({ store, esc, today, actif, addErreur: (e) => addErreur(e), title: (...a) => title(...a) });

// ---------- thème ----------
const applyTheme = (t) => t ? document.documentElement.setAttribute("data-theme", t) : document.documentElement.removeAttribute("data-theme");
applyTheme(store.get("theme", null));
$("#theme").onclick = () => {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const cur = store.get("theme", null) || (dark ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark";
  store.set("theme", next); applyTheme(next);
};

// ---------- données ----------
async function loadJSON(path) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function loadEdition(date) {
  try { state.ed = await loadJSON(date ? `data/archive/${date}.json` : "data/latest.json"); }
  catch { state.ed = null; }
  if (state.ed) { const p = await quizPool(); quizJour(state.ed, p); }
  render();
}

// ---------- quiz du jour : uniquement tes cours (flashcards + QCM tirés de tes polys) ----------
// 3 questions par matière : la question d'actu du jour si elle existe, le reste tiré de tes chapitres
// (au moins une sur les deux derniers chapitres). Tirage fixe pour une date donnée.
let POOL = null;
async function quizPool() {
  if (POOL) return POOL;
  return (POOL = (async () => {
    let cartes = [], qcms = [];
    try { cartes = (await loadJSON("data/cartes.json")).cartes; } catch {}
    await Promise.all(Object.entries(QCMS).map(async ([id, v]) => {
      try { const d = await loadJSON(v.url); (state.qcmData ||= {})[id] = d; d.questions.forEach((q) => qcms.push({ ...q, m: v.m, tag: v.court })); } catch {}
    }));
    const pool = [];
    qcms.forEach((q) => pool.push({ matiere: q.m, tag: q.tag, ch: chapKey(q.tag), question: q.question, choix: q.choix, bonne: q.bonne_reponse,
      explication: `${q.explication} ${QCM_MAT[q.m].maj} : ${q.majeure_a_ecrire}` }));
    const cours = cartes.filter((c) => ACTU.includes(c.m) && !/méthode/i.test(c.ch));
    cours.forEach((c) => {
      const voisins = cours.filter((x) => x.m === c.m && x.ch === c.ch && x.r !== c.r);
      const autres = voisins.length >= 3 ? voisins : cours.filter((x) => x.m === c.m && x.r !== c.r);
      pool.push({ matiere: c.m, tag: c.ch.replace(/ – .*/, ""), ch: chapKey(c.ch), question: c.q, bonne: c.r, faux: autres.map((x) => x.r), explication: c.r });
    });
    return pool;
  })());
}
const graine = (str) => { let h = 1779033703; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
function quizJour(ed, pool) {
  if (ed.quizCours) return ed.quiz;
  const rnd = graine(ed.date || "x"), pick = (a) => a.splice(Math.floor(rnd() * a.length), 1)[0];
  const actu = {}; (ed.quiz_version >= 2 ? ed.quiz || [] : []).forEach((q) => { if (ACTU.includes(q.matiere) && q.id && !actu[q.matiere]) actu[q.matiere] = { ...q, tag: "Actu" }; });
  const out = [];
  ACTU.forEach((m) => {
    const tous = pool.filter((q) => q.matiere === m), chs = [...new Set(tous.map((q) => q.ch))].filter((k) => /^C\d/.test(k)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true })).slice(-2);
    const recents = tous.filter((q) => chs.includes(q.ch)), pris = [];
    if (actu[m]) out.push(actu[m]);
    const n = 3 - (actu[m] ? 1 : 0);
    if (recents.length) pris.push(pick(recents));
    while (pris.length < n && tous.length) { const q = pick(tous); if (!pris.includes(q) && !pris.some((x) => x.question === q.question)) pris.push(q); }
    pris.forEach((q) => {
      if (typeof q.bonne === "number") return out.push(q);
      const faux = [...new Set(q.faux)], fx = []; while (fx.length < 3 && faux.length) fx.push(pick(faux));
      const choix = [...fx], b = Math.floor(rnd() * (fx.length + 1)); choix.splice(b, 0, q.bonne);
      out.push({ ...q, choix, bonne: b, explication: "" });
    });
  });
  ed.quiz = out; ed.quizCours = true;
  return out;
}
const qKey = (ed) => `${ed.date}#cours`;
async function loadIndicators() {
  try { state.ind = await loadJSON("data/indicateurs.json"); } catch { state.ind = null; }
  if (state.tab === "auj") render();
}
async function loadArchive() {
  const sel = $("#archive");
  let idx = [];
  try { idx = await loadJSON("data/index.json"); } catch {}
  sel.innerHTML = `<option value="">Aujourd'hui</option>` +
    idx.slice(1).map((d) => `<option value="${d}">${fmtDate(d, { day: "numeric", month: "short" })}</option>`).join("");
  sel.onchange = () => loadEdition(sel.value || null);
}

// Toutes les éditions archivées (banque d'exemples, plans, vocabulaire, erreurs)
async function loadBank() {
  if (state.bank) return;
  state.bank = "loading";
  let idx = [];
  try { idx = await loadJSON("data/index.json"); } catch {}
  const eds = await Promise.all(idx.map((d) => loadJSON(`data/archive/${d}.json`).catch(() => null)));
  state.eds = eds.filter(Boolean);
  const pool = await quizPool(); state.eds.forEach((ed) => quizJour(ed, pool));
  const seen = new Set(), items = [];
  state.eds.forEach((ed) => Object.entries(ed.rubriques || {}).forEach(([rub, list]) => list.forEach((a) => {
    if (seen.has(a.lien)) return; seen.add(a.lien);
    items.push({ ...a, rub, theme: a.theme || RUB[rub]?.nom || "Autres" });
  })));
  state.bank = items.sort((a, b) => new Date(b.date) - new Date(a.date));
  // Les articles peuvent arriver après l’ouverture d’une question du colleur.
  const ouvertes = new Set([...document.querySelectorAll(".ch-q[open] [data-colq]")].map(b => b.dataset.colq));
  render();
  for (const bouton of document.querySelectorAll(".ch-q [data-colq]")) {
    if (ouvertes.has(bouton.dataset.colq)) bouton.closest("details").open = true;
  }
}
const bankReady = () => Array.isArray(state.bank) || (loadBank(), false);

// ---------- composants communs ----------
const lvl = (n = 1) => "●".repeat(n) + "○".repeat(3 - n);
const title = (t, right = "", c) => `<div class="section-title"${c ? ` style="border-color:${c}"` : ""}><span>${t}</span><span>${right}</span></div>`;
const subtabs = (tab, list) => `<div class="chips seg">${Object.entries(list).map(([k, v]) =>
  `<button class="chip ${k === state.sub[tab] ? "on" : ""}" data-sub="${tab}:${k}">${v}</button>`).join("")}</div>`;
const bigBtn = (label, attrs) => `<button class="choice" ${attrs} style="text-align:center;font-weight:700">${label}</button>`;
const loading = (t = "Chargement…") => `<div class="empty"><p>${t}</p></div>`;

function qcm({ question, choix, bonne, explication, lien }, a, attrs, c = "var(--accent)", meta = "") {
  const answered = a !== undefined;
  return `<div class="q" style="--c:${c}">${meta}<p class="qt">${esc(question)}</p>
    ${choix.map((x, j) => `<button class="choice ${answered && j === bonne ? "ok" : ""} ${answered && j === a && a !== bonne ? "ko" : ""}" ${attrs} data-c="${j}" ${answered ? "disabled" : ""}>${String.fromCharCode(65 + j)}. ${esc(x)}</button>`).join("")}
    ${answered ? `<div class="expl"><b>${a === bonne ? "✓ Bonne réponse." : "✗ Raté."}</b> ${esc(explication)}${lien ? ` <a href="${esc(lien)}" target="_blank" rel="noopener">Source ↗</a>` : ""}</div>` : ""}</div>`;
}

// =====================================================================
//  AUJOURD'HUI
// =====================================================================
function indicateurs() {
  const L = state.ind?.indicateurs || [];
  if (!L.length) return "";
  const fr = (v, d) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const per = (p) => p.replace(/^(\d{4})-Q(\d)$/, "T$2 $1").replace(/^(\d{4})-(\d{2})$/, (_, y, m) =>
    new Date(+y, +m - 1).toLocaleDateString("fr-FR", { month: "short", year: "numeric" })).replace(/^(\d{4})-(\d{2})-(\d{2})$/, (_, y, m, d) => `${d}/${m}/${y}`);
  return title("Les chiffres à connaître", "sources officielles") + `<div class="kpis">${L.map((i) => {
      const diff = i.precedent != null ? i.valeur - i.precedent : 0;
      const arrow = Math.abs(diff) < 1e-9 ? "=" : diff > 0 ? "▲" : "▼";
      return `<details class="kpi">
        <summary>
          <div class="kpi-name">${esc(i.nom)}</div>
          <div class="kpi-val">${fr(i.valeur, i.decimales)}<small> ${esc(i.unite)}</small></div>
          <div class="kpi-sub"><span class="arr">${arrow}</span> ${per(i.periode)} · ${esc(i.zone)}</div>
        </summary>
        <div class="kpi-body">
          <p>${esc(i.definition)}</p>
          <p><b>Pourquoi c'est important :</b> ${esc(i.pourquoi)}</p>
          <p><b>Repère :</b> ${esc(i.repere)}</p>
          ${i.precedent != null ? `<p class="trad">Valeur précédente : ${fr(i.precedent, i.decimales)} (${per(i.periode_prec)})</p>` : ""}
          <div class="tags">${i.notions.map((n) => `<span class="tag">${esc(n)}</span>`).join("")}</div>
          <div class="src"><a href="${esc(i.lien)}" target="_blank" rel="noopener">${esc(i.source)} ↗</a></div>
        </div>
      </details>`;
    }).join("")}</div>`;
}

function serieJours() {
  const a = store.get("actif", {}); let n = 0;
  for (let k = today(); ; k = addDays(-1, k)) {
    if (a[k]) n++; else if (k === today()) continue; else break;
    if (n > 999) break;
  }
  return n;
}

// ---------- planning : semaine type, khôlles, DS ----------
async function loadPlan() {
  try { state.plan = await loadJSON("data/planning.json"); } catch { state.plan = null; }
  render();
}
const wdIdx = (iso) => (new Date(iso + "T12:00").getDay() + 6) % 7; // 0 = lundi
const KH_MAT = { "Économie": "eco", "Management": "mgmt", "Droit": "droit", "Maths": "maths", "Anglais": "en", "Espagnol": "es" };
const MATIN = { maths: "maths", de: "droit", mgmt: "mgmt" };
const COUL = { maths: "var(--maths)", de: "var(--droit)", mgmt: "var(--mgmt)", lang: "var(--monde)", ds: "var(--bad)", free: "var(--muted)", kh: "var(--accent)" };
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const enVacances = (iso) => (state.plan?.vacances || []).some(([a, b]) => iso >= a && iso <= b);
function dsWeekend(iso) { // [matière du samedi, matière du dimanche] pour la semaine de iso
  const P = state.plan, sat = addDays(5 - wdIdx(iso), iso);
  const k = Math.round((new Date(sat + "T12:00") - new Date(P.ds_rotation_depart + "T12:00")) / (7 * 864e5));
  const L = P.ds_rotation; return L[((k % L.length) + L.length) % L.length];
}
function evenements(iso) { // khôlles et DS de la journée
  const P = state.plan; if (!P || enVacances(iso)) return [];
  const out = (P.kholles[iso] || []).map(([h, m, salle]) => ({ type: "kholle", h, m, salle, key: KH_MAT[m] }));
  const wd = wdIdx(iso);
  if (wd === 2) out.push({ type: "ds", h: "14h-18h", m: "DS officiel" });
  if (wd === 5) out.push({ type: "ds", h: "15h-17h40", m: dsWeekend(iso)[0], we: 1 });
  if (wd === 6) out.push({ type: "ds", h: "9h30-12h10", m: dsWeekend(iso)[1], we: 2 });
  return out;
}
function prochains(n = 14, filtre = () => true) {
  const out = [];
  for (let i = 0; i <= n; i++) { const d = addDays(i); evenements(d).filter(filtre).forEach((e) => out.push({ ...e, date: d })); }
  return out;
}
const quand = (iso) => { const n = daysUntil(iso); return n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `${JOURS[wdIdx(iso)]} ${fmtDate(iso + "T12:00", { day: "numeric", month: "numeric" })}`; };

function planningJour(iso) {
  const P = state.plan, wd = wdIdx(iso), J = P.semaine[wd], tot = iso <= P.mise_en_route_jusqu_au;
  if (enVacances(iso)) return `<div class="slot" style="--c:var(--good)"><div class="h"><span>${fmtDate(iso + "T12:00", { day: "numeric", month: "short" })}</span><b>Vacances</b></div><p>Pas de semaine type pendant les vacances : on fera un plan à part.</p></div>`;
  const ds = dsWeekend(iso);
  const slot = (h, t, d, c, how) => `<div class="slot" style="--c:${COUL[c] || c}"><div class="h"><span>${esc(h)}</span><b>${esc(t)}</b></div>${d ? `<p>${esc(d)}</p>` : ""}
    ${how && P.comment[how] ? `<details><summary>Comment faire</summary><ol>${P.comment[how].map((x) => `<li>${esc(x)}</li>`).join("")}</ol></details>` : ""}</div>`;
  const kh = (P.kholles[iso] || []).map(([h, m, salle]) => slot(h, `Khôlle ${m}`, `Salle ${salle}.${KH_MAT[m] ? " Fais une série en mode khôlle le matin ou dans le trajet." : ""}`, "kh")).join("");
  let html = wd < 5 ? slot(tot ? "6h10" : "5h40", "Lever", "Eau, visage, habillé. Téléphone pas ouvert.", "free") : "";
  J.creneaux.forEach(([h, t, d, c], j) => {
    if (wd < 5 && j === 0) h = tot ? "6h20-7h05" : "5h55-7h05";
    d = d.replace("%DS1%", `Matière : ${ds[0]}. Demande le sujet dans le projet.`).replace("%DS2%", `Matière : ${ds[1]}. Demande le sujet dans le projet.`);
    html += slot(h, t, d, c, wd < 5 && j === 0 ? J.matin : c === "ds" && wd >= 5 && j === (wd === 5 ? 1 : 0) ? "ds" : null);
    if (wd < 5 && j === 0) html += slot("7h23", "Départ", "Trajet de 35 min.", "free") + kh;
  });
  if (wd === 4 || wd === 6) html += slot("21h55", "Lumière éteinte", wd === 6 ? "Téléphone posé à 21h30." : "", "free");
  return html;
}

// séance du jour, remplie selon la semaine type
function seance(iso) {
  const P = state.plan, wd = wdIdx(iso), J = P.semaine[wd], items = [];
  const tk = store.get("todo", {})[iso] || {}, cards = Array.isArray(state.cards);
  const man = (id, t, s, go) => items.push({ id, t, s, ok: !!tk[id], go });
  const auto = (t, s, ok, go) => items.push({ t, s, ok, go });
  // le dernier chapitre de chaque matière, avec son score aux questions du colleur
  const dernier = (m) => { const L = state.fiches?.[m]?.chapters; return L?.length ? L.length - 1 : 0; };
  const page = (m, label) => {
    const ch = state.fiches?.[m]?.chapters?.[dernier(m)], qs = ch && state.oral ? chapQs(m, ch) : [], S = store.get("colleur", {}), su = qs.filter((q) => S[q.id] === "ok").length;
    man(`page-${m}`, `${label} : ${ch ? ch.title : "dernier chapitre"}`, qs.length ? `colleur ${su}/${qs.length}` : "fil rouge, notions", `chap:page:${m}.${dernier(m)}`);
  };
  if (!fichesReady() || !state.chapData) chapReady();
  const vac = enVacances(iso);
  // matin
  if (!vac && J.matin === "maths") page("maths", "Maths");
  else if (!vac && J.matin === "de") { page("droit", "Droit"); page("eco", "Éco"); }
  else if (!vac && J.matin === "mgmt") page("mgmt", "Management");
  // khôlles et DS du jour
  evenements(iso).forEach((e) => {
    if (e.type === "kholle" && e.key) {
      const fait = (store.get("kholleHist", []) || []).some((x) => x.d === iso && x.m === e.key);
      auto(`Mode khôlle : ${e.m}`, e.h, fait, `reviser:kholle:${e.key}`);
    }
    if (e.type === "ds" && e.we) man(`ds${e.we}`, `DS n°${e.we} : ${e.m} (2h)`, e.h, null);
  });
  if (!vac && wd === 6) man("corr", "Corriger les 2 DS", "erreurs → carnet", "reviser:erreurs");
  // la veille d'un DS : relire le carnet d'erreurs
  const dsDemain = evenements(addDays(1, iso)).find((e) => e.type === "ds");
  if (dsDemain) auto("Relire ton carnet d'erreurs", `${dsDemain.we ? "DS " + dsDemain.m : "DS officiel"} demain`, store.get("relu", "") === iso, "reviser:erreurs:relecture");
  // soir
  if (!vac && (J.soir === "en" || J.soir === "es")) {
    const n = cards ? fichesQueue("vocab", J.soir).length : "…";
    auto(J.soir === "en" ? "Anglais · 25 min" : "Espagnol · 20 min", n === 0 ? "vocabulaire à jour" : `${n} mots puis texte à trous`, n === 0, `langues:vocab:${J.soir}`);
  }
  if (!vac && J.soir === "flash") man("colleur", "Questions du colleur · 25 min", "tes derniers chapitres", "chap");
  return items;
}

function synchroniserProfil(erreurs) {
  const { profil, srs } = actualiserCarnet(erreurs, store.get("lacunes", {}), store.get("srs", {}), today());
  store.set("srs", srs);
  store.set("lacunes", profil);
  return profil;
}

function recevoirBilan(texte) {
  state.revisionDue = false;
  const b = lireBilan(texte);
  const bilans = store.get("bilans", []);
  if (!b) state.messageBilan = "Code bilan invalide. Vérifie le lien ou le code copié.";
  else if (bilans.some(x => JSON.stringify(x) === JSON.stringify(b))) state.messageBilan = "Ce bilan a déjà été importé.";
  else {
    const liste = integrerBilan(store.get("erreurs", []), b, today(), () => crypto.randomUUID());
    store.set("erreurs", liste);
    store.set("bilans", [...bilans, b]);
    state.messageBilan = "Bilan importé · " + MATS_AG[b.m] + " · " + b.lacunes.length + (b.lacunes.length > 1 ? " points à revoir" : " point à revoir") +
      (b.note != null ? " · " + b.note + "/20" : "");
  }
  goTo("auj");
}

function lireLienBilan() {
  if (!location.hash.startsWith("#bilan=")) return;
  const lien = location.hash;
  history.replaceState(history.state, "", location.pathname + location.search);
  recevoirBilan(lien);
}

function cartesDues() {
  const pool = [...cartesDuCarnet(store.get("lacunes", {})), ...deckPool("cours", ""), ...deckPool("vocab", "")];
  return file([...new Map(pool.map(c => [c.id, c])).values()], store.get("srs", {}), today(), { nouvelles:0 });
}



// Maîtrise de chaque chapitre (moteur core/profil.js) : partagée par « Maintenant » et le tableau de bord.
function chapitresMaitrise() {
  const scores = store.get("colleur", {}), lacunes = store.get("lacunes", {}), agenda = store.get("agenda", []), bilans = store.get("bilans", []);
  const srs = store.get("srs", {}), cartes = deckPool("cours", "");
  return ["mgmt", "eco", "droit", "maths"].flatMap(m =>
    (state.fiches[m]?.chapters || []).map((c, i) => {
      const qs = chapQs(m, c);
      const correspond = nom => !!nom && [c.k, oralKey(c.k), c.title].some(t => norm(nom) === norm(t) || norm(nom).endsWith(" – " + norm(t)));
      const notes = [...agenda.filter(e => e.matiere === m && correspond(e.titre)),
        ...bilans.filter(b => b.m === m && correspond(b.ch))].map(e => e.note).filter(Number.isFinite);
      const niveau = maitriseChapitre({
        colleur:qs.some(q => scores[q.id]) ? [qs.filter(q => scores[q.id] === "ok").length, qs.length] : null,
        srs:maitrise(cartes.filter(x => x.m === m && correspond(x.ch)), srs), notes,
        lacunes:Object.values(lacunes).filter(l => l.m === m && correspond(l.ch)).length
      });
      return { m, i, ch: c.k, titre: c.title, maitrise:niveau, oral: qs.length > 0 };
    }));
}

function maintenant() {
  const lacunes = store.get("lacunes", {});
  const agenda = store.get("agenda", []), bilans = store.get("bilans", []);
  const srs = store.get("srs", {}), cartes = deckPool("cours", "");
  if (state.revisionDue) return flashUI(state.revisionDue, '<button class="read-btn" data-fin-dues>‹ Maintenant</button>');
  if (!chapReady()) return loading("Préparation de ta séance…");
  const minutes = state.dispo || 25;
  const chapitres = chapitresMaitrise();
  const echeances = [...agenda.map(e => ({ m:e.matiere, date:e.date, type:e.type })),
    ...prochains(7, e => e.type === "kholle" && e.key).map(e => ({ m:e.key, date:e.date, type:"Khôlle" }))];
  const articles = ACTU.flatMap(k => state.ed?.rubriques?.[k] || []);
  const a = quoiMaintenant({ today: today(), minutes, chapitres, echeances, lacunes, srsDues:cartesDues().length,
    heure: new Date().getHours(), journalLu: !articles.some(x => !state.read[x.lien]) });
  const c = chapitres.find(x => x.m === a.m && x.ch === a.ch);
  let titre = a.action, consigne = "", duree = a.minutes, cible = "chap";
  if (a.type === "chapitre" && c) {
    titre = c.titre;
    duree = Math.min(minutes, a.minutes);
    consigne = c.oral ? (minutes === 10 ? "Réponds à une question du colleur à voix haute." :
      "Réponds aux questions du colleur, puis reprends tes erreurs.") : "Relis les notions du chapitre.";
    cible = "chap:page:" + c.m + "." + c.i;
  } else if (a.type === "fiche") {
    const erreur = lacunes[a.lacune];
    titre = "Revois ta correction";
    consigne = erreur.notion;
    cible = "chap:erreurs:relecture";
  } else if (a.type === "exo" || a.type === "verif") {
    titre = a.type === "verif" ? "Vérifie tes acquis" : "Retrouve la correction";
    consigne = lacunes[a.lacune].notion;
    cible = "cible";
    duree = Math.min(minutes, a.minutes);
  } else if (a.type === "srs") cible = "dues";
  else if (a.type === "journal") cible = "actu:jour";
  else if (a.type === "kholle" || a.type === "epreuve") {
    titre = a.type === "kholle" ? "Khôlle blanche" : "Épreuve blanche";
    consigne = a.type === "kholle" ? "Le bouton copie ton code : colle-le dans la page du khôlleur pour qu'il teste tes lacunes." : "Version courte, chrono lancé, copie tapée ou photographiée.";
    cible = a.type;
  }
  return `<section class="now" aria-label="Maintenant">
    <div class="now-head"><h2>Maintenant</h2><span>${duree ? duree + " min" : "Libre"}</span></div>
    <div class="dispo" role="group" aria-label="Temps disponible"><span>Temps dispo</span>
      ${[10,25,45,60].map(n => `<button data-dispo="${n}" aria-pressed="${minutes === n}">${n === 60 ? "1 h" : n + " min"}</button>`).join("")}</div>
    <div aria-live="polite">
      <div class="discipline" style="--c:${COUL_M(a.m)}">${esc(MATS_AG[a.m] || (a.type === "journal" ? "Actualité" : a.type === "srs" ? "Révision" : "Chapitres"))}${a.type === "chapitre" ? " · " + esc(a.ch) : ""}</div>
      <h3>${esc(titre)}</h3>${consigne ? `<p>${esc(consigne)}</p>` : ""}
      <p class="why"><b>Pourquoi ?</b> ${esc(a.pourquoi.replace("dans 0 j", "aujourd’hui").replace("kholle", "khôlle").replace("(ds)", "(DS)"))}</p>
    </div>
    ${cible === "kholle" ? `<a class="go" style="text-decoration:none" href="${KHOLLEUR}" target="_blank" rel="noopener" data-kholle-v2="${a.m}" data-kh-ch="">Go <span aria-hidden="true">→</span></a>`
      : cible === "epreuve" ? `<a class="go" style="text-decoration:none" href="${EPREUVE}" target="_blank" rel="noopener">Go <span aria-hidden="true">→</span></a>`
      : `<button class="go" data-now="${cible}" data-error-id="${esc(lacunes[a.lacune]?.erreurId || "")}" data-oral="${!!c?.oral}">Go <span aria-hidden="true">→</span></button>`}
  </section>`;
}


function aujourdhui() {
  const accueil = (state.messageBilan ? `<p class="bilan" role="status">${esc(state.messageBilan)} <button class="read-btn" data-fermer-bilan>Fermer</button></p>` : "") + maintenant();
  if (state.revisionDue) return accueil;
  const ed = state.ed, n = ed?.notion_du_jour;
  const concours = store.get("concours", "2028-04-12");
  if (!state.plan) return accueil + loading(state.plan === null ? "Planning indisponible (connexion ?)." : "Chargement…");
  const t = today(), wk = state.planWeek || 0, monday = addDays(7 * wk - wdIdx(t), t), jour = state.planDay ?? wdIdx(t), iso = addDays(jour, monday);
  const perso = store.get("agenda", []).filter((e) => e.date >= t).map((e) => ({ ...e, perso: true }));
  const next = [...prochains(14, (e) => e.type === "kholle" || e.we), ...perso].sort((a, b) => a.date.localeCompare(b.date))[0];
  const items = seance(t), done = items.filter((i) => i.ok).length, pct = items.length ? Math.round((100 * done) / items.length) : 0;
  const nextTxt = next ? next.perso ? `${esc(next.type)} ${esc(MAT[next.matiere] || next.matiere || "")} ${esc(next.titre || "")}`
    : next.type === "kholle" ? `Khôlle ${esc(next.m)} · ${esc(next.h)}` : `DS ${esc(next.m)} · ${esc(next.h)}` : "";
  return accueil + `<div class="stats" style="grid-template-columns:repeat(2,1fr)">
      <div class="stat"><b>${daysUntil(concours)}</b><span>jours avant les écrits</span></div>
      <div class="stat"><b>${serieJours()}</b><span>jour${serieJours() > 1 ? "s" : ""} d’affilée</span></div>
    </div>
    ${next ? `<a href="#" class="next-ev" data-goto="${next.type === "kholle" && next.key ? `reviser:kholle:${next.key}` : next.perso ? "moi:agenda" : "reviser:erreurs:relecture"}"><b>${nextTxt}</b> <span>${quand(next.date)}</span></a>` : ""}
    ${munDuJour()}
    ${title("Ta séance du jour")}
    <div class="progress"><div class="row"><span>${done === items.length && done ? "Séance terminée, bravo !" : "Progression"}</span><span>${done}/${items.length}</span></div>
      <div class="track"><div class="fill" style="width:${pct}%"></div></div></div>
    <div class="todo">${items.map((x) => `<a href="#" ${x.go ? `data-goto="${x.go}"` : `data-tick="${x.id}"`} class="${x.ok ? "ok" : ""}"><span class="tick" ${x.id ? `data-tick="${x.id}"` : ""}></span><span>${esc(x.t)}</span><small>${esc(x.s)}</small></a>`).join("") || `<a href="#" data-goto="chap"><span class="tick"></span><span>Rien d'imposé aujourd'hui</span><small>chapitres</small></a>`}</div>
    ${title("Ton planning")}
    <div class="week-nav"><button class="read-btn" data-pweek="-1" aria-label="Semaine précédente">‹</button>
      <span>${wk === 0 ? "Cette semaine" : wk === 1 ? "Semaine prochaine" : wk === -1 ? "Semaine dernière" : "Semaine"} · du ${fmtDate(monday + "T12:00", { day: "numeric", month: "numeric" })} au ${fmtDate(addDays(6, monday) + "T12:00", { day: "numeric", month: "numeric" })}</span>
      <button class="read-btn" data-pweek="1" aria-label="Semaine suivante">›</button></div>
    <div class="days">${["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map((l, j) => `<button class="${wk === 0 && j === wdIdx(t) ? "today" : ""} ${j === jour ? "on" : ""}" data-pday="${j}">${l}</button>`).join("")}</div>
    <p class="lead" style="margin-top:10px"><b style="color:var(--ink)">${esc(state.plan.semaine[jour].nom)} ${fmtDate(iso + "T12:00", { day: "numeric", month: "numeric" })}</b> · ${esc(state.plan.semaine[jour].sous)}</p>
    <div class="slots">${planningJour(iso)}</div>
    ${n ? `<div class="notion" style="margin-top:22px">
      <div class="kicker">Notion du jour · ${esc(n.matiere)}</div>
      <h3>${esc(n.titre)}</h3><p>${esc(n.definition)}</p><p class="ex">${esc(n.exemple)}</p></div>` : ""}`;
}

// =====================================================================
//  ACTU
// =====================================================================
function articleCard(a, rub) {
  const c = RUB[rub]?.c, isRead = state.read[a.lien];
  return `<details class="card ${isRead ? "read" : ""}" style="--c:${c}">
    <summary>
      <div class="meta"><span class="pill">${esc(a.source)}</span><span>${fmtDate(a.date)}</span><span class="lvl" title="Difficulté">${lvl(a.niveau)}</span></div>
      <h3>${esc(a.titre)}</h3>
      <p class="resume">${esc(a.resume)}</p>
      <div class="more-hint">Comprendre & exploiter ↓</div>
    </summary>
    <div class="body">
      <div class="block"><h4>Pourquoi c'est important</h4><p>${esc(a.contexte)}</p></div>
      <div class="block"><h4>Notions du programme</h4><div class="tags">${(a.notions || []).map((n) => `<span class="tag">${esc(n)}</span>`).join("")}</div></div>
      <div class="block"><h4>Dans ta copie</h4><p>${esc(a.copie)}</p></div>
      ${a.auteur ? `<div class="block"><h4>Auteur ou règle à mobiliser</h4><p>${esc(a.auteur)}</p></div>` : ""}
      ${a.accroche ? `<div class="block"><h4>Accroche prête à recopier</h4><p class="quote">${esc(a.accroche)}</p></div>` : ""}
      ${Array.isArray(a.vocab) && a.vocab.length ? `<div class="block"><h4>Vocabulaire</h4><div class="vocab">${a.vocab.filter((v) => Array.isArray(v) && v[0]).map(([t, d]) => `<div><b>${esc(t)}</b><small>${esc(d || "")}</small></div>`).join("")}</div></div>` : ""}
      <div class="src">
        <a href="${esc(a.lien)}" target="_blank" rel="noopener">Lire sur ${esc(a.source)} ↗</a>
        <span><button class="read-btn" data-garder="${esc(a.lien)}" data-rub="${rub}">${store.get("gardees", {})[a.lien] ? "✓ Gardée" : "Garder"}</button>
        <button class="read-btn" data-read="${esc(a.lien)}">${isRead ? "✓ Lu" : "Marquer lu"}</button></span>
      </div>
      <div class="trad" style="margin-top:6px">Titre original : « ${esc(a.titre_original)} » — ${fmtHour(a.date)}</div>
    </div>
  </details>`;
}

function actusDuJour() {
  const ed = state.ed;
  const list = ACTU.map((k) => [k, (ed.rubriques?.[k] || [])[0]]).filter(([, a]) => a);
  return title("Les actus du jour", `${list.length} sujets`) +
    `<p class="lead">Une actu par matière, chacune reliée à une notion du cours : à placer en QRA, en veille juridique ou en application dans une étude de cas.</p>` +
    list.map(([k, a]) => `<div class="kicker" style="margin:14px 4px 6px;color:${RUB[k].c}">${RUB[k].nom}</div>` + articleCard(a, k)).join("") + indicateurs();
}

function exemples() {
  if (!bankReady()) return loading("Chargement de tes exemples…");
  const q = (state.bankQ || "").toLowerCase(), th = state.bankTheme || "";
  const counts = {};
  state.bank.forEach((a) => ACTU.includes(a.rub) && (counts[a.theme] = (counts[a.theme] || 0) + 1));
  const list = state.bank.filter((a) => ACTU.includes(a.rub) && (!th || a.theme === th) &&
    (!q || [a.titre, a.resume, a.copie, ...(a.notions || [])].join(" ").toLowerCase().includes(q)));
  return title("Banque d'exemples", `${list.length} actus`) + `
    <p class="lead">Toutes les actus depuis le début, classées par thème du programme. Avant un DS ou une khôlle, ouvre le thème et pioche tes exemples datés.</p>
    <input id="bankq" class="search" type="search" placeholder="Rechercher : inflation, Keynes, contrat…" value="${esc(state.bankQ || "")}">
    <div class="chips"><button class="chip ${th ? "" : "on"}" data-btheme="">Tous</button>${Object.keys(counts).sort().map((t) =>
      `<button class="chip ${t === th ? "on" : ""}" data-btheme="${esc(t)}">${esc(t)} <small>${counts[t]}</small></button>`).join("")}</div>
    ${list.map((a) => `<details class="card" style="--c:${RUB[a.rub]?.c}">
      <summary><div class="meta"><span class="pill">${esc(a.theme)}</span><span>${fmtDate(a.date, { day: "numeric", month: "short", year: "numeric" })}</span></div>
        <h3>${esc(a.titre)}</h3><p class="resume">${esc(a.resume)}</p></summary>
      <div class="body"><div class="block"><h4>Dans ta copie</h4><p>${esc(a.copie)}</p></div>
        <div class="tags">${(a.notions || []).map((n) => `<span class="tag">${esc(n)}</span>`).join("")}</div>
        <div class="src"><a href="${esc(a.lien)}" target="_blank" rel="noopener">Lire sur ${esc(a.source)} ↗</a></div></div>
    </details>`).join("") || `<div class="empty"><p>Aucun exemple pour cette recherche.</p></div>`}`;
}

function actu() {
  const s = state.sub.actu;
  return subtabs("actu", { jour: "Les actus du jour", exemples: "Banque d'exemples" })
    + (s === "exemples" ? exemples() : actusDuJour());
}

// =====================================================================
//  FICHES (révision espacée, SRS) — cours et vocabulaire
// =====================================================================

const NEW_PER_DAY = { cours: 12, vocab: 8 };
const cardId = (c) => { let h = 0; for (const ch of c.m + c.q) h = (h * 31 + ch.charCodeAt(0)) | 0; return "c" + (h >>> 0).toString(36); };

async function loadCards() {
  if (state.cards) return;
  state.cards = "loading";
  try { state.cards = (await loadJSON("data/cartes.json")).cartes.map((c) => ({ ...c, id: cardId(c) })); }
  catch { state.cards = []; }
  render();
}

// vocabulaire du jour de toutes les éditions -> fiches
function vocabEditions() {
  const eds = Array.isArray(state.bank) ? state.eds : state.ed ? [state.ed] : [];
  const seen = new Set(), out = [];
  eds.forEach((ed) => (ed.langues?.vocab || []).forEach((v) => {
    const m = v.langue === "es" ? "es" : "en", k = m + v.mot;
    if (!v.mot || seen.has(k)) return; seen.add(k);
    const c = { m, ch: "Vocabulaire de l'actu", q: v.mot, r: `${v.traduction}${v.exemple ? " — « " + v.exemple + " »" : ""}` };
    out.push({ ...c, id: cardId(c) });
  }));
  return out;
}

function deckPool(deck, filtre) {
  if (deck === "dues") return cartesDues();
  if (deck === "cible") return cartesDuCarnet(store.get("lacunes", {})).filter(c => c.id === state.cible);
  if (!Array.isArray(state.cards)) return [];
  if (deck === "vocab") {
    const l = filtre ?? state.lang ?? "";
    return [...state.cards.filter((c) => c.m === "en" || c.m === "es"), ...vocabEditions()].filter((c) => !l || c.m === l);
  }
  const m = filtre ?? state.ficheMat ?? "";
  return state.cards.filter((c) => MAT[c.m] && (!m || c.m === m));
}

function fichesQueue(deck, filtre) {
  const prog = store.get("srs", {}), t = today(), pool = deckPool(deck, filtre);
  if (deck === "dues" || deck === "cible") return decalerRatee(pool);
  const due = file(pool, prog, t, { nouvelles:0 });
  const nd = store.get("newDay", {}), left = Math.max(0, NEW_PER_DAY[deck] - (nd.d === t ? nd[deck] || 0 : 0));
  const groups = {}; pool.filter((c) => !prog[c.id]).forEach((c) => (groups[c.m] ||= []).push(c));
  const mixed = []; for (let i = 0; mixed.length < left && Object.values(groups).some((g) => g[i]); i++) Object.values(groups).forEach((g) => g[i] && mixed.push(g[i]));
  return decalerRatee([...due, ...mixed.slice(0, left)]);
}

function decalerRatee(cartes) {
  const i = cartes.findIndex(c => c.id === state.derniereRatee);
  if (i >= 0) cartes.push(...cartes.splice(i, 1));
  return cartes;
}

function flashUI(deck, chips) {
  if (!Array.isArray(state.cards)) { loadCards(); return loading("Chargement des fiches…"); }
  const prog = store.get("srs", {}), queue = fichesQueue(deck), c = queue[0];
  if (deck === "vocab" || deck === "cours") {
    const pool = deckPool(deck), connues = pool.filter(x => prog[x.id]?.reps >= 3).length;
    chips += `<p class="lead">${connues} bien sues sur ${pool.length} fiches</p>`;
  }
  const retour = '<button class="read-btn" data-fin-dues>Retour à Maintenant</button>';
  if (!c) return chips + `<section class="memo"><h2>Séance terminée</h2><p>Tu as revu toutes les cartes prévues ici.</p>${retour}</section>`;
  const [type, aide] = formats[typeCarte(c)];
  const visible = state.showBack && state.carteVisible === c.id;
  const choix = ["Raté", "Difficile", "Bien", "Facile"].map((nom, note) => {
    const jours = grade(prog[c.id], note, today()).int;
    return `<button data-grade="${note}" data-deck="${deck}">${nom}<small>${jours ? jours === 1 ? "Demain" : "Dans " + jours + " j" : "À refaire"}</small></button>`;
  }).join("");
  return chips + `<section class="memo" aria-label="Révision">
    <div class="now-head"><h2>Révision</h2><span>${queue.length} à revoir</span></div>
    <div class="discipline" style="--c:${COUL_M(c.m)}">${esc(MATS_AG[c.m] || c.m)} · ${type}</div>
    <small>${c.src ? "Carnet d’erreurs · " : ""}${esc(c.ch)}</small>
    <h3>${esc(c.q)}</h3>
    ${visible ? `${c.w ? `<div class="reponse"><b>Ton erreur</b><p>${esc(c.w)}</p></div>` : ""}<div class="reponse"><b>${c.src ? "À retenir" : "Réponse"}</b><p>${esc(c.r)}</p></div>
      <p>Comment as-tu répondu ?</p><div class="notations">${choix}</div>`
    : `<p>${c.src ? "Retrouve la correction sans regarder tes notes." : aide}</p>
      <button class="go" data-flip="${esc(c.id)}">Voir la réponse <span aria-hidden="true">→</span></button>`}
    <footer>${prog[c.id]?.reps ? "Intervalle actuel · " + prog[c.id].int + " j" : c.src ? "Créée depuis le carnet" : "Nouvelle carte"}</footer>
  </section>`;
}

function gradeCard(deck, note) {
  const c = fichesQueue(deck)[0];
  if (!c || !state.showBack || state.carteVisible !== c.id) return;
  const prog = store.get("srs", {}), t = today();
  if (!prog[c.id]) {
    const nd = store.get("newDay", {}), n = nd.d === t ? nd : { d:t };
    n[deck] = (n[deck] || 0) + 1;
    store.set("newDay", n);
  }
  prog[c.id] = grade(prog[c.id], note, t);
  if (c.src) {
    const profil = noterLacune(store.get("lacunes", {}), c.src, note, t);
    if (profil[c.src]?.etat === "verifiee") {
      delete prog[c.id];
      const liste = store.get("erreurs", []);
      for (const e of liste) if (cleNotion(e.m, (e.chap || "").split(" · ")[0], e.erreur) === c.src) e.ok = true;
      store.set("erreurs", liste);
    } else store.set("lacunes", profil);
  }
  state.derniereRatee = note === 0 ? c.id : null;
  if (note && deck === "cible") state.cible = null;
  store.set("srs", prog);
  actif();
  state.showBack = false;
}


function fiches() {
  const m = state.ficheMat || "";
  return flashUI("cours", `<p class="lead">Les flashcards de ton cours, les auteurs, les grands arrêts et les formules de maths. Une carte ratée revient le jour même, les intervalles évoluent selon tes réponses.</p>
    <div class="chips">${Object.entries({ "": "Tout", ...MAT }).map(([k, v]) => `<button class="chip ${k === m ? "on" : ""}" data-fmat="${k}">${v}</button>`).join("")}</div>`);
}

// =====================================================================
//  RÉVISER : quiz, plans, méthodes, classement
// =====================================================================
function recordResult() {
  const ed = state.ed, ans = state.answers[qKey(ed)] || {};
  const hist = store.get("history", {}), bySub = {};
  ed.quiz.forEach((q, i) => {
    if (ans[i] === undefined) return;
    const s = (bySub[q.matiere] ||= { ok: 0, n: 0 }); s.n++; if (ans[i] === q.bonne) s.ok++;
  });
  hist[ed.date] = { ok: Object.values(bySub).reduce((a, s) => a + s.ok, 0), n: ed.quiz.length, bySub };
  store.set("history", hist);
}
function aggregat() {
  const hist = store.get("history", {}), agg = {};
  Object.values(hist).forEach((h) => Object.entries(h.bySub || {}).forEach(([m, s]) => {
    const a = (agg[m] ||= { ok: 0, n: 0 }); a.ok += s.ok; a.n += s.n;
  }));
  return agg;
}

function pointsFaibles(agg) {
  const weak = ACTU.filter((m) => agg[m]?.n >= 3).sort((a, b) => agg[a].ok / agg[a].n - agg[b].ok / agg[b].n)[0];
  if (!weak) return title("Tes points faibles") + `<p class="lead">Termine quelques quiz : l'appli repérera ta matière la plus fragile et te fera retravailler tes erreurs.</p>`;
  if (!bankReady()) return "";
  const missed = [];
  state.eds.forEach((ed) => (ed.quiz || []).forEach((q, i) => {
    const a = state.answers[qKey(ed)]?.[i];
    if (q.matiere === weak && a !== undefined && a !== q.bonne) missed.push({ ...q, key: `${ed.date}:${i}` });
  }));
  const retry = (state.retry ||= {});
  const p = Math.round((100 * agg[weak].ok) / agg[weak].n);
  return title(`Tes points faibles : ${RUB[weak].nom}`, `${p}%`, RUB[weak].c) +
    `<p class="lead">${missed.length ? "Refais les questions que tu as ratées dans cette matière." : "Aucune erreur à refaire pour l'instant dans cette matière."}</p>` +
    missed.slice(0, 5).map((q) => qcm(q, retry[q.key], `data-retry="${q.key}"`, RUB[weak].c)).join("");
}

function quiz() {
  const ed = state.ed, ans = state.answers[qKey(ed)] || {};
  const finished = ed.quiz.length && Object.keys(ans).length === ed.quiz.length;
  const score = ed.quiz.filter((q, i) => ans[i] === q.bonne).length;
  return `${finished ? `<div class="final"><div class="kicker">Score du jour</div><b>${score}/${ed.quiz.length}</b><div class="trad">${score >= 7 ? "Excellent, tu tiens la cadence concours." : score >= 5 ? "Solide. Relis les explications ratées." : "Relis les corrections : c'est comme ça qu'on progresse."}</div></div>` : ""}
    ${title(`Quiz du ${fmtDate(ed.date, { day: "numeric", month: "long" })}`, `${Object.keys(ans).length}/${ed.quiz.length}`)}
    <p class="lead">Uniquement tes cours : 3 questions par matière tirées de tes polys (dont une sur tes derniers chapitres), plus la question d'actu du jour quand il y en a une.</p>
    ${ed.quiz.map((q, i) => { const rub = RUB[q.matiere] || RUB.eco;
      return qcm(q, ans[i], `data-q="${i}"`, rub.c, `<div class="meta"><span class="pill">${rub.nom}${q.tag ? ` · ${esc(q.tag)}` : ""}</span><span>Q${i + 1}</span></div>`); }).join("")}
    ${pointsFaibles(aggregat())}`;
}

// ---------- entraînement : maths, cas pratique, sujet (format ECT) ----------
const reveal = (k, label) => state.shown[k] || store.get("vus", {})[k] ? null : bigBtn(label, `data-vu="${k}"`);

function planCard(p, date, open) {
  const k = `plan:${date}`, btn = open ? null : reveal(k, "Voir le plan type");
  return `<div class="q" style="--c:var(--accent)">
    <div class="meta"><span class="pill">${esc(p.matiere)}</span><span>${fmtDate(date)}</span></div>
    <p class="qt">${esc(p.sujet)}</p>
    ${btn ? `<p class="lead" style="margin:0 0 6px">Prends 15 minutes au brouillon : définis chaque terme, trouve la tension, écris ta problématique et un plan en 2 parties et 2 sous-parties. Ensuite, compare.</p>${btn}`
    : `<div class="block"><h4>Analyse des termes</h4><p>${esc(p.analyse)}</p></div>
      <div class="block"><h4>Problématique</h4><p>${esc(p.problematique)}</p></div>
      ${p.parties.map((x, i) => `<div class="block"><h4>${["I", "II", "III"][i]}. ${esc(x.titre)}</h4>${(x.sous || []).map((s, j) => `<p>${"AB"[j] || "•"}. ${esc(s)}</p>`).join("")}</div>`).join("")}
      ${p.exemples?.length ? `<div class="block"><h4>À mobiliser</h4>${p.exemples.map((e) => `<p>• ${esc(e)}</p>`).join("")}</div>` : ""}`}
  </div>`;
}

function casCard(c, date) {
  const btn = reveal(`cas:${date}`, "Voir le corrigé en syllogisme");
  return `<div class="q" style="--c:var(--droit)">
    <div class="meta"><span class="pill">Cas pratique</span><span>${fmtDate(date)}</span></div>
    <p>${esc(c.faits)}</p><p class="qt">${esc(c.question)}</p>
    ${btn ? `<p class="lead" style="margin:0 0 6px">Rédige les 4 étapes : qualification des faits, problème juridique, majeure, conclusion.</p>${btn}`
    : [["1. Qualification des faits", c.qualification], ["2. Problème juridique", c.probleme], ["3. Majeure", c.majeure], ["4. Conclusion", c.conclusion]]
      .map(([h, t]) => `<div class="block"><h4>${h}</h4><p>${esc(t)}</p></div>`).join("")}
  </div>`;
}

function mathsCard(m, k) {
  const btn = reveal(k, "Voir la correction");
  return `<div class="q" style="--c:var(--accent)">
    <div class="meta"><span class="pill">Maths</span><span class="lvl">${lvl(m.niveau)}</span></div>
    <h3 style="margin:4px 0">${esc(m.titre)}</h3><p class="math">${esc(m.enonce)}</p>
    ${btn || `<div class="block"><h4>Correction</h4>${m.etapes.map((s) => `<p class="math">${esc(s)}</p>`).join("")}</div>
      <div class="expl"><b>Résultat :</b> <span class="math">${esc(m.resultat)}</span>${m.piege ? `<br><b>Piège :</b> ${esc(m.piege)}` : ""}</div>`}
  </div>`;
}

function entrainement() {
  const ed = state.ed, s = state.trainSub || "machine";
  const chips = `<div class="chips wrap" style="padding-bottom:12px">${Object.entries({ machine: "Machine à exos", maths: "Maths du jour", qcm: "QCM", cas: "Cas pratique", sujet: "QRA / veille" }).map(([k, v]) =>
    `<button class="chip ${k === s ? "on" : ""}" data-train="${k}">${v}</button>`).join("")}</div>`;
  const vide = `<p class="lead">Rien aujourd'hui : ça arrive avec la prochaine édition du matin.</p>`;
  let html = "", older = "";
  const eds = bankReady() ? state.eds.filter((e) => e.date !== ed?.date) : [];
  if (s === "machine") return chips + mxView();
  if (s === "qcm") return chips + qcmCours(state.qcmId);
  if (s === "maths") {
    html = `<p class="lead">Deux exercices par jour sur le chapitre en cours, corrigés pas à pas. Fais-les sur papier avant de regarder.</p>` +
      ((ed?.maths || []).map((m, i) => mathsCard(m, `maths:${ed.date}:${i}`)).join("") || vide);
    older = eds.filter((e) => e.maths?.length).slice(0, 20).map((e) => e.maths.map((m, i) =>
      `<details class="card"><summary><div class="meta"><span class="pill">Maths</span><span>${fmtDate(e.date)}</span></div><h3>${esc(m.titre)}</h3></summary><div class="body">${mathsCard(m, `maths:${e.date}:${i}`)}</div></details>`).join("")).join("");
  } else if (s === "cas") {
    html = ed?.cas_pratique ? casCard(ed.cas_pratique, ed.date) : vide;
    older = eds.filter((e) => e.cas_pratique).slice(0, 20).map((e) =>
      `<details class="card"><summary><div class="meta"><span class="pill">Cas pratique</span><span>${fmtDate(e.date)}</span></div><h3>${esc(e.cas_pratique.question)}</h3></summary><div class="body">${casCard(e.cas_pratique, e.date)}</div></details>`).join("");
  } else {
    html = ed?.plan ? planCard(ed.plan, ed.date) : vide;
    older = eds.filter((e) => e.plan).slice(0, 20).map((e) =>
      `<details class="card"><summary><div class="meta"><span class="pill">${esc(e.plan.matiere)}</span><span>${fmtDate(e.date)}</span></div><h3>${esc(e.plan.sujet)}</h3></summary><div class="body">${planCard(e.plan, e.date, true)}</div></details>`).join("");
  }
  return chips + html + (older ? title("Jours précédents") + older : "");
}

// ---------- QCM de cours (droit T1 C2 : les majeures) ----------
const QCMS = {
  "droit-c3": { url: "data/qcm-droit-c3.json", m: "droit", nom: "Droit · T1 C3 – Justice et preuve", court: "Droit C3", n: 20 },
  "droit-c2": { url: "data/qcm-droit-c2.json", m: "droit", nom: "Droit · T1 C2 – Sources du droit", court: "Droit C2", n: 18 },
  "mgmt-c34": { url: "data/qcm-mgmt-c34.json", m: "mgmt", nom: "Management · C3-C4 – Les diagnostics", court: "Mgmt C3-C4", n: 12 },
  "eco-c3": { url: "data/qcm-eco-c3.json", m: "eco", nom: "Économie · T1 C3 – Relations entre agents", court: "Éco C3", n: 10 },
};
const QCM_MAT = { droit: { c: "var(--droit)", maj: "Majeure à écrire", rev: "Majeures à revoir", lead: "Pour chaque situation, trouve la bonne règle. Après ta réponse, recopie la majeure toute prête dans ton syllogisme." },
  mgmt: { c: "var(--mgmt)", maj: "Théorisation à dire", rev: "Théorisations à revoir", lead: "Choisis la bonne notion, puis retiens la théorisation (définition + auteur) à placer en khôlle ou en DS." },
  eco: { c: "var(--eco)", maj: "À placer en QRA", rev: "Notions à revoir", lead: "Choisis la bonne réponse, puis retiens la phrase à placer dans ta QRA." } };
const qcmNom = (id) => QCMS[id].nom.replace(/^[^·]+· /, "");
const melange = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function qcmNouvelle(id, ids) {
  const s = { ids: melange(ids), perm: {}, ans: {}, saved: false };
  ids.forEach((q) => (s.perm[q] = melange([0, 1, 2, 3])));
  store.set(`qcm:${id}`, s); return s;
}
function qcmCours(id = "droit-c3") {
  if (!QCMS[id]) id = "droit-c3";
  const M = QCM_MAT[QCMS[id].m];
  const d = (state.qcmData ||= {})[id];
  if (!d) { fetch(QCMS[id].url).then((r) => r.json()).then((x) => { state.qcmData[id] = x; render(); }).catch(() => {}); return loading("Chargement du QCM…"); }
  const byId = Object.fromEntries(d.questions.map((q) => [q.id, q]));
  let s = store.get(`qcm:${id}`, null);
  if (!s || !s.ids.every((k) => byId[k])) s = qcmNouvelle(id, d.questions.map((q) => q.id));
  const n = s.ids.length, faites = s.ids.filter((k) => s.ans[k] !== undefined);
  const rates = faites.filter((k) => s.ans[k] !== byId[k].bonne_reponse), fini = faites.length === n;
  if (fini && !s.saved) {
    const h = store.get("qcmHist", {}); (h[id] ||= []).unshift({ date: new Date().toISOString(), ok: n - rates.length, n, rates });
    store.set("qcmHist", h); s.saved = true; store.set(`qcm:${id}`, s);
  }
  const note = Math.round(((n - rates.length) / n) * 200) / 10;
  const bilan = fini ? `<div class="final"><div class="kicker">${n < d.questions.length ? "Tes erreurs refaites" : "Ta note"}</div><b>${String(note).replace(".", ",")}/20</b>
      <div class="trad">${n - rates.length}/${n} bonnes réponses.</div></div>
    ${rates.length ? `${title(M.rev, rates.length)}${rates.map((k) => `<div class="block"><h4>${esc(byId[k].majeure)}</h4><p>${esc(byId[k].majeure_a_ecrire)}</p></div>`).join("")}
      ${bigBtn(`Refaire mes ${rates.length} erreur${rates.length > 1 ? "s" : ""}`, `data-qcmretry="${id}"`)}` : `<p class="lead">Aucune erreur, tout est acquis.</p>`}
    ${bigBtn(`Recommencer les ${d.questions.length} questions`, `data-qcmnew="${id}"`)}` : "";
  const hist = (store.get("qcmHist", {})[id] || []).slice(0, 8);
  const choix = `<div class="chips">${Object.entries(QCMS).map(([k, v]) => `<button class="chip ${k === id ? "on" : ""}" data-qcmsel="${k}">${v.court}</button>`).join("")}</div>`;
  return `${choix}<p class="lead">${M.lead}</p>
    ${bilan}
    ${title(QCMS[id].nom, `${faites.length}/${n}`)}
    ${s.ids.map((k, i) => { const q = byId[k], p = s.perm[k], a = s.ans[k];
      const vue = { question: q.question, choix: p.map((o) => q.choix[o]), bonne: p.indexOf(q.bonne_reponse), explication: q.explication };
      return qcm(vue, a === undefined ? undefined : p.indexOf(a), `data-qcm="${id}" data-qk="${k}"`, M.c,
        `<div class="meta"><span class="pill">${QCMS[id].court}</span><span>Q${i + 1}</span></div>`)
        + (a !== undefined ? `<div class="block" style="border-left:3px solid ${M.c};padding-left:10px;margin:-6px 0 14px"><h4>${M.maj} · ${esc(q.majeure)}</h4><p>${esc(q.majeure_a_ecrire)}</p></div>` : ""); }).join("")}
    ${hist.length ? title("Tes résultats") + `<table class="hist">${hist.map((x) => `<tr><td>${fmtDate(x.date.slice(0, 10), { day: "numeric", month: "short" })}</td><td>${String(Math.round((x.ok / x.n) * 200) / 10).replace(".", ",")}/20 (${x.ok}/${x.n})</td></tr>`).join("")}</table>` : ""}`;
}

// Méthodes : reprises de la méthodologie de ton prof (ECT 2026/2027)
const METHODES = [
  { t: "Structure de l'épreuve de droit et d'économie", m: "eco", e: [
    "Deux parties de poids égal : Économie et Droit, chacune en 2 ou 3 exercices.",
    "Économie : analyse d'un dossier documentaire (questions avec calculs, sans plan) + question à réponse argumentée (QRA). Note de synthèse à l'ESSEC.",
    "Droit : cas pratique (syllogisme) + analyse d'une décision de justice, et/ou réflexion de veille juridique.",
    "Exemple en 2 h : dossier 25 min, QRA 35 min, cas pratique 35 min, décision de justice 25 min."] },
  { t: "Économie : analyse d'un dossier", m: "eco", e: [
    "Réponds de façon structurée sans plan : définition, mécanisme, appui sur le document.",
    "Pose tous les calculs (VA = CA − CI, productivité, taux de variation, IHH…) puis interprète-les.",
    "Discute les affirmations du document : un chiffre ne prouve pas tout (ex : productivité en hausse ≠ salariés plus efficaces, effet des machines ou de l'externalisation)."] },
  { t: "Économie : question à réponse argumentée (QRA)", m: "eco", e: [
    "Brouillon : interroge chaque terme du sujet (double sens, liens entre eux) pour faire apparaître des tensions.",
    "Mobilise les connaissances théoriques précises (auteurs, théories) liées au sujet, et vérifie que chacune y répond.",
    "Construis un plan en 2 parties et 2 sous-parties qui répond à ta problématique.",
    "Introduction : accroche, définitions et liens entre les termes, problématique personnelle, annonce des 2 parties.",
    "Développement : dans chaque sous-partie, un ou plusieurs auteurs et théories expliqués et illustrés par des données récentes.",
    "Plus développée à Ecricome qu'à l'ESSEC. À l'ESSEC, ne réutilise pas le dossier de la note de synthèse."] },
  { t: "Économie : note de synthèse", m: "eco", e: [
    "500 mots (± 10 %), compte-les régulièrement.",
    "Brouillon en tableau : une colonne par document, idées principales reformulées.",
    "Regroupe les idées en grandes catégories : plan souvent binaire (constats / solutions, causes / conséquences).",
    "Intro de 10 lignes max (accroche, problématique, annonce), puis 2 parties et 2 sous-parties avec plan apparent.",
    "Tous les documents mobilisés, aucune connaissance extérieure, pas de paraphrase, titre imposé respecté."] },
  { t: "Droit : cas pratique (syllogisme)", m: "droit", e: [
    "Qualification des faits (la mineure) : traduis la situation en termes juridiques (chaque partie, le lien qui les unit), sans encore parler de droit.",
    "Problème juridique : une question abstraite, valable pour tous les cas similaires (jamais « Madame X peut-elle… ? »).",
    "Majeure : les règles de droit applicables (loi, jurisprudence).",
    "Conclusion : applique les règles aux faits, réponds à la question et précise les conséquences juridiques."] },
  { t: "Droit : analyse d'une décision de justice", m: "droit", e: [
    "Identification : juridiction, date, lieu (une décision de 1re instance n'a pas la portée d'un arrêt de la Cour de cassation).",
    "Parties et qualité procédurale : demandeur / défendeur, appelant / intimé, demandeur / défendeur au pourvoi (pas les noms propres).",
    "Qualification juridique des faits, chronologique, sans paraphrase ni détail inutile.",
    "Problème de droit, sous forme de question abstraite.",
    "Procédure : tableau degré / juridiction / parties / sens de la décision.",
    "Moyens (arguments juridiques) et prétentions (ce qui est réclamé) : ne pas les confondre.",
    "Solution : explique le raisonnement du juge (le motif), sans recopier."] },
  { t: "Droit : veille juridique", m: "droit", e: [
    "Thème imposé : « Libertés individuelles et activité économique des entreprises ». Ne traite que le champ précis du sujet.",
    "Introduction : accroche tirée de l'actualité, définition précise des termes, problématique, annonce des 2 parties.",
    "Développement : 2 parties et 2 sous-parties ; chacune = une idée, son fondement juridique, une brève explication, un exemple réel et récent.",
    "Conclusion très brève : une ou deux phrases qui répondent à la problématique."] },
  { t: "Management : étude de cas", m: "mgmt", e: [
    "Lis d'abord les questions, puis les annexes en notant les informations utiles pour chacune.",
    "Pour chaque réponse : notion du cours définie → application au cas avec des éléments chiffrés ou cités des annexes → conclusion.",
    "Mobilise les outils : PESTEL, forces de Porter, diagnostic interne, modèle LCAG.",
    "Pas de récitation de cours sans lien avec le cas."] },
  { t: "Langues : essay et traduction", m: "monde", e: [
    "Essay : intro (accroche, problématique, annonce), 2 ou 3 paragraphes argumentés avec exemples d'actu, conclusion. Respecte le nombre de mots.",
    "Varie les connecteurs (however, whereas, moreover / sin embargo, mientras que, además).",
    "Version : comprends tout le texte avant de traduire ; thème : méfie-toi des faux-amis et des calques."] },
  { t: "Maths : le premier geste", m: "mgmt", e: [
    "Calculer → je souligne l'opération prioritaire. Simplifier une fraction → je décompose haut et bas.",
    "Développer → les flèches, puis tous les produits avec leur signe. Factoriser → facteur commun, sinon identité.",
    "Résoudre → je reconnais la forme (produit nul, quotient nul, x² = a…). Inéquation → je retourne le signe si je divise par un négatif.",
    "Étudier un signe → je factorise puis tableau de signe."] },
];
function methodes() {
  return `<p class="lead">Les méthodes de ton prof, à relire avant chaque DS.</p>` + METHODES.map((x) =>
    `<details class="card" style="--c:${RUB[x.m].c}"><summary><h3>${esc(x.t)}</h3><div class="more-hint">Ouvrir la méthode ↓</div></summary>
      <div class="body">${x.e.map((s, i) => `<div class="block"><h4>Étape ${i + 1}</h4><p>${esc(s)}</p></div>`).join("")}</div></details>`).join("");
}

// ---------- fiches de cours (Droit / Éco / Management / Maths) ----------
const COURS = { droit: "Droit", eco: "Éco", mgmt: "Mgmt", maths: "Maths", methodes: "Méthodes" };
const norm = (s) => strip(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
async function loadFiches() {
  if (state.fiches) return;
  state.fiches = "loading";
  try { state.fiches = await loadJSON("data/fiches.json"); } catch { state.fiches = null; }
  render();
}
const fichesReady = () => (state.fiches && state.fiches !== "loading") || (!state.fiches && loadFiches(), false);
function ficheItem(it, uLabel, m, thOnly) {
  const tex = m === "maths";
  return `<div class="it" data-it><div class="k"><span class="ref">${it.k}</span>${it.s ? `<span class="src2">${it.s}</span>` : ""}${it.a ? `<span class="chip2">${it.a}</span>` : ""}${it.bonus ? `<span class="chip2 bonus">hors poly</span>` : ""}</div>
    ${tex ? `<div class="t tex">${it.f}</div><p class="u tex"><b>${uLabel} :</b> ${it.c}</p>
      <div class="exo tex"><b>Mini-exo :</b> ${it.ex}</div>
      <details class="corr"><summary>Voir la correction</summary><div class="tex"><p><b>Formule :</b> ${it.formule}</p><p><b>Application :</b> ${it.app}</p></div></details>`
    : it.pd ? `<p class="pd"><b>Problème de droit :</b> ${it.pd}</p><div class="t maj"><b>Majeure :</b>${it.t}</div><p class="u"><b>${uLabel} :</b> ${it.c}</p>`
    : thOnly ? `<p class="th">${it.th}</p>`
    : `${it.th ? `<p class="th">${it.th}</p>` : ""}<p class="t">${it.t}</p>${it.u ? `<p class="u"><b>${uLabel} :</b> ${it.u}</p>` : ""}${it.n ? `<p class="u"><b>Chiffre / exemple :</b> ${it.n}</p>` : ""}${it.w ? `<p class="w">⚠ ${it.w}</p>` : ""}`}</div>`;
}
const tableHTML = (rows) => `<div class="tbl"><table class="hist">${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</table></div>`;
function cours() {
  const m = COURS[state.coursMat] ? state.coursMat : store.get("coursMat", "droit");
  const chips = `<div class="chips">${Object.entries(COURS).map(([k, v]) => `<button class="chip ${k === m ? "on" : ""}" data-cmat="${k}">${v}</button>`).join("")}</div>`;
  if (m === "methodes") return chips + methodes();
  if (!fichesReady()) return chips + loading("Chargement des fiches…");
  const d = state.fiches[m], q = norm(state.coursQ || ""), rev = store.get("coursRev", false), open = store.get("coursOpen", {}), th = m !== "maths" && store.get("coursTh", false);
  // Droit : deux blocs séparés. « Majeures » = le cours (article : règle en une ligne + définitions) ; « Cas pratiques » = les situations type.
  const dv = m === "droit" ? store.get("droitVue", "maj") : null, cas = dv === "cas";
  const isCas = (g) => /^Cas pratiques/.test(g.h);
  let html = "", hits = 0;
  d.chapters.forEach((ch, ci) => {
    let inner = "";
    if (dv === "maj" && !th) (ch.maj || []).forEach((g) => {
      const items = g.items.filter((it) => !q || norm(it.k + " " + it.r).includes(q));
      if (items.length) { hits += items.length; inner += `<h4 class="gh">${g.h}</h4>` + items.map((it) => `<div class="it mj" data-it><div class="k"><span class="ref">${it.k}</span></div><p class="t">${it.r}</p></div>`).join(""); }
    });
    ch.groups.forEach((g) => {
      if (dv && isCas(g) !== cas) return;
      const items = g.items.filter((it) => (!th || it.th) && (!q || norm([it.k, it.s, it.a, it.th, it.pd, it.t, it.u, it.n, it.f, it.c, it.ex].join(" ")).includes(q)));
      if (items.length) { hits += items.length; inner += `<h4 class="gh">${g.h}</h4>` + items.map((it) => ficheItem(it, d.uLabel, m, th)).join(""); }
    });
    if (q && !inner) return;
    if (!q && !th && !cas && ch.box) inner += `<div class="box"><div class="bt">${ch.box.title}</div>${ch.box.lines ? `<ol>${ch.box.lines.map((l) => `<li>${l}</li>`).join("")}</ol>` : ""}${ch.box.table ? tableHTML(ch.box.table) : ""}</div>`;
    if (!q && !th && ch.qra) inner += `<div class="box"><div class="bt">Sujet de QRA type</div><p><b>${ch.qra.sujet}</b></p><ol>${ch.qra.plan.map((p) => `<li>${p}</li>`).join("")}</ol></div>`;
    const id = `${m}-${ci}`;
    html += `<details class="card fch" data-fch="${id}" ${q || (open[id] ?? ci === 0) ? "open" : ""} style="--c:${RUB[m]?.c || "var(--maths)"}"><summary><span class="chk">${ch.k}</span><h3>${ch.title}</h3><p class="resume trad">${ch.sub}</p></summary><div class="body">${inner}</div></details>`;
  });
  if (!q && !th && !cas && d.extra) html += `<details class="card fch" data-fch="${m}-x" ${open[m + "-x"] ? "open" : ""}><summary><span class="chk">Mémo</span><h3>${d.extra.title}</h3></summary><div class="body">${tableHTML(d.extra.table)}</div></details>`;
  if (q && !hits) html += `<div class="empty"><p>Rien pour « ${esc(state.coursQ)} » ici. Essaie une autre matière.</p></div>`;
  const vue = dv ? `<div class="chips seg">${[["maj", "Majeures"], ["cas", "Cas pratiques"]].map(([k, v]) => `<button class="chip ${k === dv ? "on" : ""}" data-dvue="${k}">${v}</button>`).join("")}</div>` : "";
  return chips + vue + `<p class="lead">${cas ? d.leadCas : d.lead}</p>
    <input id="coursq" class="search" type="search" placeholder="Chercher (ex. 55, QPC, Porter, PIB, somme)" value="${esc(state.coursQ || "")}">
    <div class="chips">${m !== "maths" && !cas ? `<button class="chip ${th ? "on" : ""}" data-cth>${th ? "✓ " : ""}Théorisations seules</button>` : ""}<button class="chip ${rev ? "on" : ""}" data-crev>${rev ? "✓ " : ""}Mode révision : touche pour révéler</button></div>
    <div class="fiches ${rev ? "rev" : ""}">${html}</div>`;
}

// ---------- carnet d'erreurs ----------
const MAT_ERR = { maths: "Maths", droit: "Droit", eco: "Éco", mgmt: "Management", en: "Anglais", es: "Espagnol" };
const COUL_M = (m) => RUB[m]?.c || (["maths", "en", "es", "cg"].includes(m) ? "var(--" + m + ")" : "var(--monde)");
function addErreur(e) {
  const L = store.get("erreurs", []), deja = e.src && L.find((x) => x.src === e.src);
  if (deja) { deja.n = (deja.n || 1) + 1; deja.ok = false; deja.date = today(); }
  else L.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: today(), pourquoi: "", n: 1, ...e });
  store.set("erreurs", L);
}
function relecture(L) {
  const f = state.errMat || "", list = L.filter((e) => !e.ok && (!f || e.m === f)), i = state.relIdx || 0, e = list[i];
  const head = `<div class="jeu-top"><button class="read-btn" data-er-mode="">✕ Quitter</button><b>📖 Relecture avant DS</b><span>${Math.min(i + 1, list.length)}/${list.length}</span></div>`;
  if (!e) { if (store.get("relu", "") !== today()) store.set("relu", today()); actif();
    return head + `<div class="final"><div class="kicker">Carnet relu</div><b>✓</b><div class="trad">${list.length ? "Tu as tout relu. Bon DS !" : "Aucune erreur à revoir ici."}</div></div>${bigBtn("Recommencer", 'data-er-restart')}`; }
  return head + `<div class="q" style="--c:${COUL_M(e.m)}"><div class="meta"><span class="pill">${esc(MAT_ERR[e.m] || e.m)}${e.chap ? " · " + esc(e.chap) : ""}</span>${e.n > 1 ? `<span>raté ${e.n} fois</span>` : ""}</div>
    <p class="qt">✗ ${esc(e.erreur)}</p>
    ${state.relShow ? `<div class="expl"><b>Correction :</b> ${esc(e.correction)}${e.pourquoi ? `<br><b>Pourquoi je me suis trompé :</b> ${esc(e.pourquoi)}` : ""}</div>
      <button class="read-btn" data-carte-erreur="${esc(e.id)}">Réviser cette carte</button>
      <div class="flash-btns"><button class="choice ko" data-rel="0">À revoir encore</button><button class="choice ok" data-rel="1">✓ Je maîtrise</button></div>`
    : bigBtn("Voir la correction", "data-rel-show")}</div>`;
}
function erreurs() {
  const L = store.get("erreurs", []), f = state.errMat || "";
  if (state.errMode === "relecture") return relecture(L);
  const ed = state.errEdit ? L.find((x) => x.id === state.errEdit) : null, v = ed || {};
  const counts = {}; L.filter((e) => !e.ok).forEach((e) => (counts[e.m] = (counts[e.m] || 0) + 1));
  const aRevoir = L.filter((e) => !e.ok && (!f || e.m === f)).length;
  const list = L.filter((e) => (!f || e.m === f) && (state.errAll || !e.ok));
  const groupes = Object.keys(MAT_ERR).filter((m) => list.some((e) => e.m === m));
  const card = (e) => `<div class="q err ${e.ok ? "done" : ""}" style="--c:${COUL_M(e.m)}">
      <div class="meta"><span class="pill">${esc(e.chap || "Sans chapitre")}</span><span>${fmtDate(e.date + "T12:00")}${e.n > 1 ? ` · ×${e.n}` : ""}${e.src ? " · auto" : ""}</span></div>
      <p><b class="x-ko">✗</b> ${esc(e.erreur)}</p><p><b class="x-ok">✓</b> ${esc(e.correction)}</p>
      <p class="trad">Pourquoi : ${e.pourquoi ? esc(e.pourquoi) : `<i>à compléter (touche Modifier)</i>`}</p>
      <div class="src"><button class="read-btn" data-er-edit="${e.id}">Modifier</button><button class="read-btn" data-er-ok="${e.id}">${e.ok ? "↺ À revoir" : "✓ Maîtrisée"}</button><button class="read-btn" data-er-del="${e.id}">✕</button></div></div>`;
  return `<p class="lead">Une ligne par erreur : l'erreur, la correction, et surtout <b>pourquoi</b> tu t'es trompé. Les erreurs des QCM, du quiz et du mode khôlle arrivent ici toutes seules. Relis-le la veille de chaque DS.</p>
    <button class="read-btn" data-revoir-dues>Cartes dues · ${cartesDues().length}</button>
    ${bigBtn(`📖 Relecture avant DS · ${aRevoir} erreur${aRevoir > 1 ? "s" : ""}`, 'data-er-mode="relecture"')}
    <details class="card" ${ed || !L.length ? "open" : ""} style="margin-top:12px"><summary><h3>${ed ? "Modifier l'erreur" : "＋ Ajouter une erreur"}</h3></summary><div class="body">
      <div class="form">
        <select id="er-m" class="search">${Object.entries(MAT_ERR).map(([k, x]) => `<option value="${k}" ${k === (v.m || f || "maths") ? "selected" : ""}>${x}</option>`).join("")}</select>
        <input id="er-chap" class="search" maxlength="60" placeholder="Chapitre" value="${esc(v.chap || "")}">
      </div>
      <textarea id="er-err" class="search" rows="2" placeholder="L'erreur (ce que j'ai écrit ou cru)">${esc(v.erreur || "")}</textarea>
      <textarea id="er-cor" class="search" rows="2" placeholder="La correction">${esc(v.correction || "")}</textarea>
      <textarea id="er-pq" class="search" rows="2" placeholder="Pourquoi je me suis trompé">${esc(v.pourquoi || "")}</textarea>
      <div class="flash-btns">${ed ? bigBtn("Annuler", 'id="er-cancel"') : ""}${bigBtn(ed ? "Enregistrer" : "Ajouter au carnet", 'id="er-save"')}</div>
    </div></details>
    <div class="chips"><button class="chip ${f ? "" : "on"}" data-er-mat="">Toutes</button>${Object.entries(MAT_ERR).map(([k, x]) => `<button class="chip ${k === f ? "on" : ""}" data-er-mat="${k}">${x}${counts[k] ? ` <small>${counts[k]}</small>` : ""}</button>`).join("")}</div>
    ${groupes.map((m) => title(MAT_ERR[m], `${list.filter((e) => e.m === m).length}`, COUL_M(m)) + list.filter((e) => e.m === m).map(card).join("")).join("")
      || `<div class="empty"><p>${L.length ? "Rien à revoir ici." : "Ton carnet est vide pour l'instant."}</p></div>`}
    ${L.some((e) => e.ok) ? `<p style="text-align:center"><button class="read-btn" data-er-all>${state.errAll ? "Masquer" : "Afficher"} les erreurs maîtrisées</button></p>` : ""}`;
}

// ---------- mode khôlle ----------
const KH_NOM = { maths: "Maths", droit: "Droit", eco: "Économie", mgmt: "Management", en: "Anglais", es: "Espagnol" };
const chapKey = (s = "") => { const x = /C(?:h)?\.?\s*(\d+)/.exec(s); return x ? "C" + x[1] : /intro/i.test(s) ? "Intro" : /méthode/i.test(s) ? "Méthode" : "Autres"; };
function khPool(m) {
  const out = [], F = state.fiches?.[m];
  if (F?.chapters) F.chapters.filter((ch) => !ch.nopoly).forEach((ch) => ch.groups.forEach((g) => g.items.forEach((it) => out.push({
    id: `f:${m}:${it.k}`, ch: chapKey(ch.k), chNom: `${ch.k} – ${ch.title}`, html: true, tex: m === "maths",
    q: it.pd ? `${it.pd}<br><i>Écris la majeure.</i>` : m === "maths" ? `${it.k} : formule et conditions ?` : m === "droit" ? `Définis : ${it.k}` : `${it.k}${it.a ? ` (${it.a})` : ""} : définis et explique.`,
    r: it.pd ? `${it.t}<p><b>Conclusion :</b> ${it.c}</p>` : m === "maths" ? `${it.f}<p>${it.c}</p>` : it.th ? `<p><b>Théorisation :</b> ${it.th}</p>${it.n ? `<p><b>Exemple :</b> ${it.n}</p>` : ""}` : `${it.t}${it.u ? `<br><b>${F.uLabel} :</b> ${it.u}` : ""}${it.n ? `<br><b>Exemple :</b> ${it.n}` : ""}`,
  }))));
  (Array.isArray(state.cards) ? state.cards : []).filter((c) => c.m === m).forEach((c) => out.push({ id: c.id, ch: chapKey(c.ch), chNom: c.ch, q: c.q, r: c.r }));
  return out;
}
function kholle() {
  if (!fichesReady() || !Array.isArray(state.cards)) { loadCards(); return loading("Chargement…"); }
  const prochaines = prochains(14, (e) => e.type === "kholle");
  const nk = prochaines.find((e) => e.key);
  const m = KH_NOM[state.khMat] ? state.khMat : nk?.key || "eco";
  const pool = khPool(m), keys = [...new Set(pool.map((x) => x.ch))].sort((a, b) => (b[0] === "C") - (a[0] === "C") || a.localeCompare(b, "fr", { numeric: true }));
  const nums = keys.filter((k) => /^C\d/.test(k));
  state.khMat = m;
  const sel = (state.khCh ||= {})[m] ||= nums.length ? nums.slice(-2) : keys;
  const chips = `<div class="chips">${Object.entries(KH_NOM).map(([k, v]) => `<button class="chip ${k === m ? "on" : ""}" data-khm="${k}">${v}</button>`).join("")}</div>`;
  const pause = prochaines.filter((e) => !e.key).map((e) => `${e.m} ${quand(e.date)}`);
  const info = prochaines.length ? `<div class="next-ev" style="margin-bottom:14px">${prochaines.slice(0, 3).map((e) => `<div><b>${esc(e.m)}</b> · ${quand(e.date)} · ${esc(e.h)} · salle ${esc(e.salle)}</div>`).join("")}</div>` : "";
  const j = state.kh;
  if (j && j.m === m) {
    const it = j.list[j.i];
    const head = `<div class="jeu-top"><button class="read-btn" data-kh-quit>✕ Arrêter</button><b>🎤 Khôlle ${KH_NOM[m]}</b><span>${Math.min(j.i + 1, j.list.length)}/${j.list.length}</span></div>`;
    if (!it) return head + `<div class="final"><div class="kicker">Série terminée</div><b>${j.ok}/${j.list.length}</b><div class="trad">${j.rates.length ? `${j.rates.length} question${j.rates.length > 1 ? "s" : ""} ratée${j.rates.length > 1 ? "s" : ""} : elles sont dans ton carnet d'erreurs.` : "Rien de raté, tu es prêt."}</div></div>
      <div class="flash-btns">${bigBtn("Nouvelle série", "data-kh-start")}${bigBtn("Carnet d'erreurs", 'data-goto="reviser:erreurs"')}</div>`;
    return head + `<div class="q" style="--c:${COUL_M(m)}"><div class="meta"><span class="pill">${esc(it.chNom)}</span></div>
      <p class="qt ${it.tex ? "tex" : ""}">${it.html ? it.q : esc(it.q)}</p>
      <p class="trad">Réponds à voix haute, comme devant le colleur, puis vérifie.</p>
      ${j.show ? `<div class="expl ${it.tex ? "tex" : ""}">${it.html ? it.r : esc(it.r)}</div>
        <div class="flash-btns"><button class="choice ko" data-kh-grade="0">✗ Raté</button><button class="choice ok" data-kh-grade="1">✓ Je savais</button></div>`
      : bigBtn("Voir la réponse", "data-kh-flip")}</div>`;
  }
  const dispo = pool.filter((x) => sel.includes(x.ch)).length;
  return chips + info + `<p class="lead">Une série de questions sur les derniers chapitres vus, à faire le matin d'une khôlle ou dans le trajet. Ce que tu rates part dans le carnet d'erreurs.${pause.length ? ` Philo et lettres sont en pause : pas de questions.` : ""}</p>
    ${title("Chapitres", `${dispo} questions`)}
    <div class="chips wrap">${keys.map((k) => `<button class="chip ${sel.includes(k) ? "on" : ""}" data-khc="${k}">${k}</button>`).join("")}</div>
    <div style="margin-top:14px">${dispo ? bigBtn(`Lancer une série de ${Math.min(10, dispo)} questions`, "data-kh-start") : `<p class="lead">Choisis au moins un chapitre.</p>`}</div>
    ${title("Vraie khôlle")}<p class="lead">Sujet tiré, préparation chronométrée, exposé à la voix, puis un khôlleur qui relance et note sur une grille. Le bouton copie un code : colle-le dans la page pour qu'il teste tes lacunes${khLacunes(m).length ? ` (${khLacunes(m).length} en ce moment)` : ""}.</p>
    <a class="go" style="text-decoration:none" href="${KHOLLEUR}" target="_blank" rel="noopener" data-kholle-v2="${m}" data-kh-ch="${esc(sel[sel.length - 1] || "")}">Passer une khôlle de ${KH_NOM[m]} <span aria-hidden="true">→</span></a>
    ${title("À l'oral")}<div class="chips wrap"><a class="chip" href="piege.html?mode=kholle">🎙️ Colleur ECT : khôlle orale</a><a class="chip" href="piege.html?mode=setup">🪤 Piège à scroll : installer</a></div>
    ${(store.get("kholleHist", []) || []).filter((x) => x.m === m).length ? title("Tes séries") + `<table class="hist">${store.get("kholleHist", []).filter((x) => x.m === m).slice(0, 6).map((x) => `<tr><td>${fmtDate(x.d + "T12:00", { day: "numeric", month: "short" })}</td><td>${x.ok}/${x.n}</td></tr>`).join("")}</table>` : ""}`;
}
// Khôlleur v2 (artifact claude.ai, abonnement). Un artifact ne reçoit pas les paramètres d'URL :
// on copie un code KH1 (matière, chapitre, lacunes ouvertes) que la page lit quand on le colle.
const KHOLLEUR = "https://claude.ai/artifact/VrpBWwgrCnbcDyp56AUMJW";
const EPREUVE = "https://claude.ai/artifact/MKMxmSoE72i1vUr9FrWZwc"; // sujets originaux au format des DS, chrono, correction (copie tapée ou photo)
function khLacunes(m) { return Object.values(store.get("lacunes", {})).filter((l) => l.m === m && l.etat !== "verifiee").sort((a, b) => b.n - a.n).map((l) => l.notion).slice(0, 5); }
function codeKholle(m, ch) { return "KH1:" + btoa(unescape(encodeURIComponent(JSON.stringify({ m, ch, lacunes: khLacunes(m) })))); }
function khStart() {
  const m = KH_NOM[state.khMat] ? state.khMat : prochains(14, (e) => e.type === "kholle").find((e) => e.key)?.key || "eco";
  const sel = state.khCh?.[m] || [];
  state.khMat = m; state.kh = { m, list: melange(khPool(m).filter((x) => sel.includes(x.ch))).slice(0, 10), i: 0, ok: 0, rates: [], show: false };
}
function khGrade(ok) {
  const j = state.kh, it = j.list[j.i]; if (!it) return;
  if (ok) j.ok++; else { j.rates.push(it); addErreur({ m: j.m, chap: it.chNom, erreur: strip(it.q), correction: strip(it.r), src: `kh:${it.id}` }); }
  j.i++; j.show = false; actif();
  if (j.i >= j.list.length) { const h = store.get("kholleHist", []); h.unshift({ d: today(), m: j.m, ok: j.ok, n: j.list.length }); store.set("kholleHist", h.slice(0, 60)); }
}

// =====================================================================
//  CHAPITRES : une page par chapitre (fil rouge, notions, pièges, actu, colleur)
// =====================================================================
const CH_MAT = { eco: "Éco", droit: "Droit", mgmt: "Mgmt", maths: "Maths", langues: "Langues" };
async function loadChap() {
  if (state.chapData) return;
  state.chapData = "loading";
  const [c, o, mu] = await Promise.all([loadJSON("data/chapitres.json").catch(() => ({})), loadJSON("data/oral.json").catch(() => ({ questions: [] })),
    loadJSON("data/munitions.json").catch(() => ({}))]);
  state.chapData = c; state.oral = o.questions || []; state.mun = mu; render();
}
const chapReady = () => { const f = fichesReady(); if (!state.chapData) loadChap(); return f && state.chapData && state.chapData !== "loading"; };
const oralKey = (k) => k.replace(/\s*·\s*/g, " ").replace(/^Ch\.\s*(\d+)/, "C$1");
const chapQs = (m, ch) => (state.oral || []).filter((q) => q.m === m && q.ch === oralKey(ch.k));
const chapCouleur = (m) => RUB[m]?.c || "var(--maths)";
// actus de la banque reliées au chapitre (par les notions de l'article)
function chapArticles(m, ch) {
  if (!ACTU.includes(m) || !Array.isArray(state.bank)) return [];
  const keys = new Set();
  const addA = (a) => norm(a).replace(/\(.*?\)|\d{4}/g, "").split(/[;,/]| et /).forEach((x) => { x = x.replace(/^[a-z]\.\s*([a-z]\.\s*)?/, "").trim(); if (x.length > 4) keys.add(x); });
  ch.groups.forEach((g) => g.items.forEach((it) => { keys.add(norm(it.k)); if (it.a) addA(it.a); }));
  (ch.maj || []).forEach((g) => g.items.forEach((it) => keys.add(norm(it.k))));
  const K = [...keys].filter((k) => k.length > 3);
  return state.bank.filter((a) => a.rub === m && (a.notions || []).some((n) => { const x = norm(n); return K.some((k) => x.includes(k) || (x.length > 4 && k.includes(x))); })).slice(0, 6);
}
const actuMini = (a) => `<div class="ch-act"><div class="d">${fmtDate(a.date, { day: "numeric", month: "short" })} · ${esc(a.source)}</div><b>${esc(a.titre)}</b>
  <p>${esc(a.copie)}</p>${a.accroche ? `<p class="quote" style="font-size:15px">${esc(a.accroche)}</p>` : ""}<a href="${esc(a.lien)}" target="_blank" rel="noopener">Lire l'article ↗</a></div>`;

// ---------- munitions : une ligne par jurisprudence, chiffre ou exemple, rattachée à son chapitre ----------
const chapMun = (m, ch) => (state.mun?.[m] || []).filter((x) => x.ch === ch.k).sort((a, b) => (b.d || "").localeCompare(a.d || ""));
const munNew = (x) => x.auto && x.d && (Date.now() - new Date(x.d + "T12:00")) / 864e5 < 3;
const munLine = (x) => `<div class="mun${munNew(x) ? " new" : ""}"><b>${esc(x.k)}</b><p>${esc(x.r)}</p>${x.lien ? `<a href="${esc(x.lien)}" target="_blank" rel="noopener">${x.d ? fmtDate(x.d + "T12:00", { day: "numeric", month: "short" }) + " · " : ""}${esc(x.src || "source")} ↗</a>` : ""}</div>`;
const MUN_NOM = { droit: "Jurisprudences et affaires", eco: "Chiffres et actus pour tes QRA", mgmt: "Exemples d'entreprises" };
function munPage(m) {
  const F = state.fiches[m];
  const body = F.chapters.map((ch, i) => ({ ch, i })).reverse().map(({ ch, i }) => {
    const L = chapMun(m, ch);
    return L.length ? `<h4 class="gh"><a href="#" data-chopen="${m}.${i}">${ch.k} · ${ch.title} ›</a></h4>` + L.map(munLine).join("") : "";
  }).join("");
  const n = (state.mun?.[m] || []).length;
  return `<button class="read-btn ch-back" data-chback>‹ ${CH_MAT[m]}</button><div class="ch-kick" style="--c:${chapCouleur(m)}">${CH_MAT[m]} · ${n} munitions</div>
    <h1 class="ch-t">${MUN_NOM[m]}</h1>
    <p class="lead">Une ligne chacune, rangée dans son chapitre. L'édition du matin en ajoute toute seule (elles restent ici au lieu de disparaître avec l'actu). Avant un DS : retiens-en 2 ou 3 par chapitre, pas toutes.</p>
    <div class="muns" style="--c:${chapCouleur(m)}">${body || `<p class="lead">Rien pour l'instant.</p>`}</div>`;
}
function munLangues() {
  const T = state.mun?.langues?.[state.lang] || [];
  if (!T.length) return langChips() + loading("Pas encore de munitions pour cette langue.");
  return langChips() + `<p class="lead">Par thème : 5 mots et 3 faits récents à recaser dans un essay ou une synthèse. L'édition du matin remplace le plus vieux fait par un neuf.</p>` +
    T.map((t) => `<div class="mun-th"><h3>${esc(t.t)}</h3><div class="mun-vo">${t.vocab.map(([w, f]) => `<span><b>${esc(w)}</b> ${esc(f)}</span>`).join("")}</div>
      ${t.ex.map((x) => `<div class="mun"><p>${esc(x.r)}</p>${x.lien ? `<a href="${esc(x.lien)}" target="_blank" rel="noopener">${x.d ? fmtDate(x.d + "T12:00", { day: "numeric", month: "short" }) + " · " : ""}${esc(x.src || "")} ↗</a>` : ""}</div>`).join("")}</div>`).join("");
}
// la munition du jour (écran Aujourd'hui) : tirage fixe pour la date, sur les 2 derniers chapitres de chaque matière
function munDuJour() {
  if (!state.mun) { if (!state.chapData) loadChap(); return ""; }
  if (!fichesReady()) return "";
  const pool = [];
  ["droit", "eco", "mgmt"].forEach((m) => state.fiches[m]?.chapters.forEach((ch, i) => { if (i >= state.fiches[m].chapters.length - 2) chapMun(m, ch).forEach((x) => pool.push({ x, m, i, ch })); }));
  if (!pool.length) return "";
  let h = 0; for (const c of today()) h = (h * 31 + c.charCodeAt(0)) | 0;
  const { x, m, i, ch } = pool[Math.abs(h) % pool.length];
  return `<a href="#" class="mun-jour" data-chopen="${m}.${i}" style="--c:${chapCouleur(m)}"><span class="ch-kick">Munition du jour · ${CH_MAT[m]} ${ch.k}</span><b>${esc(x.k)}</b><span>${esc(x.r)}</span></a>`;
}

function chapPage(m, i) {
  const F = state.fiches[m], ch = F?.chapters[i];
  if (!ch) { state.chapOpen = null; return chapHome(); }
  const X = state.chapData[m]?.[ch.k] || {}, S = store.get("colleur", {}), rev = store.get("coursRev", false);
  const qs = chapQs(m, ch), sus = qs.filter((q) => S[q.id] === "ok").length, isCas = (g) => /^Cas pratiques/.test(g.h);
  let notions = (ch.maj || []).map((g) => `<h4 class="gh">${g.h}</h4>` + g.items.map((it) => `<div class="it mj" data-it><div class="k"><span class="ref">${it.k}</span></div><p class="t">${it.r}</p></div>`).join("")).join("");
  notions += ch.groups.filter((g) => !isCas(g)).map((g) => `<h4 class="gh">${g.h}</h4>` + g.items.map((it) => ficheItem(it, F.uLabel, m, false)).join("")).join("");
  const cas = ch.groups.filter(isCas);
  const arts = ACTU.includes(m) ? (bankReady() ? chapArticles(m, ch) : null) : [], mun = chapMun(m, ch);
  const sec = (id, t, right = "") => `<h2 class="ch-h" id="${id}">${t}${right ? `<small>${right}</small>` : ""}</h2>`;
  const nav = [["ch-fil", "Fil rouge", X.fil], ["ch-not", "Notions", 1], ["ch-pg", "Pièges", X.pieges], ["ch-mun", "Munitions", mun.length || arts?.length], ["ch-col", "Colleur", qs.length]].filter((x) => x[2]);
  return `<div class="ch-page" style="--c:${chapCouleur(m)}">
    <button class="read-btn ch-back" data-chback>‹ ${CH_MAT[m]}</button>
    <header class="ch-hero"><div class="ch-kick">${CH_MAT[m]} · ${ch.k}</div><h1 class="ch-t">${ch.title}</h1><p>${ch.sub}</p></header>
    <div class="chips">${nav.map(([id, t]) => `<a class="chip" href="#${id}" data-chjump="${id}">${t}</a>`).join("")}</div>
    ${X.fil ? sec("ch-fil", "Le chapitre en 1 minute") + `<ol class="ch-fil">${X.fil.map((l) => `<li>${l}</li>`).join("")}</ol>` : ""}
    ${sec("ch-not", "Les notions")}
    <div class="chips"><button class="chip ${rev ? "on" : ""}" data-crev>${rev ? "✓ " : ""}Mode test : cacher les définitions</button></div>
    <div class="fiches ${rev ? "rev" : ""}">${notions}
      ${ch.box ? `<div class="box"><div class="bt">${ch.box.title}</div>${ch.box.lines ? `<ol>${ch.box.lines.map((l) => `<li>${l}</li>`).join("")}</ol>` : ""}${ch.box.table ? tableHTML(ch.box.table) : ""}</div>` : ""}
      ${ch.qra ? `<div class="box"><div class="bt">Sujet de QRA type</div><p><b>${ch.qra.sujet}</b></p><ol>${ch.qra.plan.map((p) => `<li>${p}</li>`).join("")}</ol></div>` : ""}
      ${cas.length ? `<details class="corr ch-cas"><summary>Cas pratiques types (${cas.reduce((n, g) => n + g.items.length, 0)})</summary>${cas.map((g) => `<h4 class="gh">${g.h}</h4>` + g.items.map((it) => ficheItem(it, F.uLabel, m, false)).join("")).join("")}</details>` : ""}
    </div>
    ${X.pieges ? sec("ch-pg", "Les pièges") + X.pieges.map(([t, x]) => `<div class="ch-pg"><b>${t}</b><p>${x}</p></div>`).join("") : ""}
    ${mun.length || arts?.length ? sec("ch-mun", "Tes munitions", mun.length ? `${mun.length}` : "") + `<p class="lead">${{ droit: "Les arrêts et affaires à citer", eco: "Les chiffres et actus à placer en QRA", mgmt: "Les entreprises à citer en application" }[m] || "À placer en copie"}. Retiens-en 2 ou 3, avec la date.</p>`
      + `<div class="muns">${mun.map(munLine).join("")}</div>`
      + (arts === null ? "" : arts.length ? `<details class="corr ch-cas"><summary>Les articles complets (${arts.length})</summary>${arts.map(actuMini).join("")}</details>` : "") : ""}
    ${qs.length ? sec("ch-col", "Le colleur te demande…", `${sus}/${qs.length} sues`) + `<p class="lead">Réponds à voix haute <b>avant</b> d'ouvrir. Ce que tu rates part dans ton carnet d'erreurs.</p>
      <div class="ch-qs">${qs.map((q, j) => `<details class="ch-q" data-s="${S[q.id] || ""}" ${state.chapQ1 === q.id ? "open" : ""}><summary><span>${j + 1}. ${esc(q.q)}</span><em>${S[q.id] === "ok" ? "su" : S[q.id] === "ko" ? "à revoir" : ""}</em></summary>
        <div class="expl">${esc(q.rep)}</div><div class="flash-btns"><button class="choice ko" data-colq="${q.id}" data-v="ko">✗ Raté</button><button class="choice ok" data-colq="${q.id}" data-v="ok">✓ Je l'avais</button></div></details>`).join("")}</div>
      ${sus || qs.some((q) => S[q.id]) ? `<p style="text-align:center"><button class="read-btn" data-colreset="${m}.${i}">Remettre ce chapitre à zéro</button></p>` : ""}` : ""}
    ${bigBtn("🎤 Série khôlle sur ce chapitre (10 questions)", `data-chkh="${m}.${i}"`)}
  </div>`;
}

// Bibliothèque : une seule recherche sur tout ce que l'appli sait (fiches, majeures, munitions, vocabulaire,
// actus gardées, articles). Chaque résultat est typé et relié à sa matière et à son chapitre.
const BIB_TYPES = { "": "Tout", auteur: "Auteurs", juris: "Jurisprudences et articles", chiffre: "Chiffres et actus", entreprise: "Entreprises", vocab: "Vocabulaire", gardee: "Actus gardées" };
const estJuris = (k) => /\b(cass|ce|cedh|cjue|cons\.? ?const|cc|ca|art\.?|article|loi|arr[eê]t)\b/i.test(k);
function bibIndex() {
  if (state.bibIdx) return state.bibIdx;
  const out = [];
  ["eco", "droit", "mgmt", "maths"].forEach((m) => (state.fiches[m]?.chapters || []).forEach((ch, i) => {
    (ch.maj || []).forEach((g) => g.items.forEach((it) => out.push({ m, i, chk: ch.k, k: it.k, t: it.r, type: estJuris(it.k) ? "juris" : "notion" })));
    ch.groups.forEach((g) => g.items.forEach((it) => out.push({ m, i, chk: ch.k, k: it.k, a: it.a, t: it.th || it.t || it.pd || it.c, tex: m === "maths",
      type: it.a ? "auteur" : it.pd ? "cas" : estJuris(it.k + " " + (it.s || "")) ? "juris" : "notion", x: [it.s, it.f].join(" ") })));
  }));
  ["droit", "eco", "mgmt"].forEach((m) => (state.mun?.[m] || []).forEach((x) => {
    const i = (state.fiches[m]?.chapters || []).findIndex((c) => c.k === x.ch);
    out.push({ m, i, chk: x.ch, k: x.k, t: x.r, type: m === "droit" ? "juris" : m === "eco" ? "chiffre" : "entreprise", lien: x.lien });
  }));
  ["en", "es"].forEach((lg) => (state.mun?.langues?.[lg] || []).forEach((th) => (th.vocab || []).forEach(([mot, fr]) => out.push({ m: lg, i: -1, chk: th.t, k: mot, t: fr, type: "vocab" }))));
  out.forEach((r) => { r.n = norm([r.k, r.a, r.t, r.x].join(" ")); r.hk = norm(r.k); });
  return (state.bibIdx = out);
}
function chapRecherche(q) {
  const ty = state.bibType || "", G = store.get("gardees", {}), arts = [];
  const gardees = Object.values(G).filter((a) => norm([a.titre, a.copie, ...(a.notions || [])].join(" ")).includes(q)).map((a) => ({ ...a, type: "gardee" }));
  // Les titres qui contiennent la recherche passent devant.
  let res = bibIndex().filter((r) => r.n.includes(q) && (!ty || r.type === ty)).sort((x, y) => (y.hk.includes(q) ? 1 : 0) - (x.hk.includes(q) ? 1 : 0));
  if (Array.isArray(state.bank) && (!ty || ty === "chiffre")) state.bank.filter((a) => ACTU.includes(a.rub) && !G[a.lien] && norm([a.titre, a.copie, ...(a.notions || [])].join(" ")).includes(q)).slice(0, 15).forEach((a) => arts.push(a));
  const nom = (m) => CH_MAT[m] || { en: "Anglais", es: "Espagnol" }[m];
  const filtres = `<div class="chips">${Object.entries(BIB_TYPES).map(([k, v]) => `<button class="chip ${k === ty ? "on" : ""}" data-bibtype="${k}">${v}</button>`).join("")}</div>`;
  const ligne = (r) => r.i >= 0 ? `<a href="#" class="ch-res" data-chopen="${r.m}.${r.i}" style="--c:${chapCouleur(r.m)}"><span class="ch-kick">${nom(r.m)} · ${esc(r.chk)}</span><b>${r.type === "juris" || r.type === "chiffre" || r.type === "entreprise" ? esc(r.k) : r.k}${r.a ? ` <small>${r.a}</small>` : ""}</b><span class="${r.tex ? "tex" : ""}">${r.type === "notion" || r.type === "auteur" || r.type === "cas" ? r.t || "" : esc(r.t)}</span></a>`
    : `<div class="ch-res" style="--c:var(--monde)"><span class="ch-kick">${nom(r.m)} · ${esc(r.chk)}</span><b>${esc(r.k)}</b><span>${esc(r.t)}</span></div>`;
  return filtres
    + ((!ty || ty === "gardee") && gardees.length ? title("Tes actus gardées", `${gardees.length}`) + gardees.map(actuMini).join("") : "")
    + (ty === "gardee" ? (gardees.length ? "" : `<p class="lead">Aucune actu gardée ne correspond. Garde les meilleures depuis l'onglet Actu.</p>`)
      : title("Notions", `${res.length}`) + (res.slice(0, 50).map(ligne).join("") || `<p class="lead">Rien ici.</p>`)
      + ((!ty || ty === "chiffre") ? title("Articles", Array.isArray(state.bank) ? `${arts.length}` : "…") + (arts.map(actuMini).join("") || `<p class="lead">${Array.isArray(state.bank) ? "Aucun article." : "Chargement…"}</p>`) : ""));
}
function gardeesPage() {
  const L = Object.values(store.get("gardees", {})).sort((a, b) => (b.gardee || "").localeCompare(a.gardee || ""));
  return `<button class="read-btn ch-back" data-chback>‹ Chapitres</button>` + title("Actus gardées", `${L.length}`)
    + `<p class="lead">Tes meilleures actus, prêtes pour une QRA ou une accroche. Elles remontent aussi dans la recherche.</p>`
    + (L.map((a) => actuMini(a) + `<div style="text-align:right;margin:-4px 0 10px"><button class="read-btn" data-garder="${esc(a.lien)}">Retirer</button></div>`).join("") || `<p class="lead">Rien pour l'instant : touche « Garder » sur une actu de l'onglet Actu.</p>`);
}

function chapTheo(m) {
  const F = state.fiches[m];
  const body = F.chapters.map((ch, i) => {
    const L = m === "droit" ? (ch.maj || []).flatMap((g) => g.items).map((it) => `<div class="it mj" data-it><div class="k"><span class="ref">${it.k}</span></div><p class="t">${it.r}</p></div>`)
      : ch.groups.flatMap((g) => g.items).filter((it) => it.th).map((it) => `<div class="it" data-it><div class="k"><span class="ref">${it.k}</span>${it.a ? `<span class="chip2">${it.a}</span>` : ""}</div><p class="th">${it.th}</p></div>`);
    return L.length ? `<h4 class="gh"><a href="#" data-chopen="${m}.${i}">${ch.k} · ${ch.title} ›</a></h4>` + L.join("") : "";
  }).join("");
  const rev = store.get("coursRev", false);
  return `<button class="read-btn ch-back" data-chback>‹ ${CH_MAT[m]}</button><h1 class="ch-t">${m === "droit" ? "Toutes les majeures" : "Toutes les théorisations"}</h1>
    <p class="lead">${m === "droit" ? "Les règles à réciter en majeure, chapitre par chapitre." : "Les phrases prêtes à recopier, chapitre par chapitre."}</p>
    <div class="chips"><button class="chip ${rev ? "on" : ""}" data-crev>${rev ? "✓ " : ""}Mode test : cacher</button></div>
    <div class="fiches ${rev ? "rev" : ""}" style="--c:${chapCouleur(m)}">${body}</div>`;
}

// ---------- Mes articles dans l'ordre (droit) : tous les articles rangés par texte puis par numéro ----------
// 4 vues : tout voir, cacher la majeure (on voit l'article), cacher l'article (on voit la majeure),
// indice seul (situation floue, ordre mélangé). Toucher une ligne la révèle.
const ART_VUES = [["", "Tout"], ["maj", "Cacher la majeure"], ["ref", "Cacher l'article"], ["ind", "Indice seul"]];
const artMasque = (x) => x.maj.replace(x.g === "date" ? /^Selon .*?(\)|\d{4})\s*,/ : /^Selon (l'article|les articles) .*?(Constitution|DDHC|CESDH|TFUE|Code [a-zé ]+?)\s*,/, "Selon ……… ,");
function articlesPage() {
  if (!state.artData) {
    if (!state.artLoading) { state.artLoading = true; loadJSON("data/articles-droit.json").then((d) => { state.artData = d; render(); }).catch(() => { state.artLoading = false; }); }
    return loading("Chargement des articles…");
  }
  const A = state.artData, v = store.get("artVue", ""), fch = state.artCh || "", sh = state.artShown || (state.artShown = {});
  const CHS = [...new Set(A.items.flatMap((x) => x.ch.split(" · ")).filter((c) => c !== "hors cours"))].sort();
  const ok = (x) => !fch || (fch === "★" ? x.star : x.ch.includes(fch));
  const nStar = A.items.filter((x) => x.star).length;
  const ligne = (x) => {
    const i = A.items.indexOf(x), vu = !!sh[i] || !v;
    const tags = (x.star ? `<span class="art-star" title="Tombe souvent">★</span>` : "") + x.ch.split(" · ").map((c) => `<span class="chip2">${esc(c)}</span>`).join("");
    const ref = v === "ind" && !vu ? `<span class="ref">?</span>` : v === "ref" && !vu ? `<span class="ref">Article ?</span>` : `<span class="ref">${esc(x.ref)}</span>`;
    const maj = v === "maj" && !vu ? `<p class="t art-cache">Récite la majeure, puis touche pour vérifier.</p>`
      : v === "ind" && !vu ? `<p class="t art-cache">Trouve l'article et sa majeure, puis touche.</p>`
      : `<p class="t">${esc(v === "ref" && !vu ? artMasque(x) : x.maj)}</p>`;
    const ind = x.ind && (v === "ind" || vu) ? `<p class="art-ind">${v === "ind" ? "" : "Quand : "}${esc(x.ind)}</p>` : "";
    return `<div class="it mj art${vu ? "" : " art-off"}" data-art="${i}"><div class="k">${ref}${tags}</div>${v === "ind" ? ind + maj : maj + ind}</div>`;
  };
  let body;
  if (v === "ind") {
    if (!state.artOrdre) state.artOrdre = melange(A.items.map((_, i) => i));
    const L = state.artOrdre.map((i) => A.items[i]).filter(ok);
    body = `<p class="lead">${fch === "★" ? `Tes ${L.length} essentiels mélangés` : `Les ${L.length} articles et dates mélangés`} : tu n'as qu'une situation. Retrouve l'article, puis la phrase à écrire en copie.</p>
      <div class="chips"><button class="chip" data-artmel>Mélanger à nouveau</button></div>` + L.map(ligne).join("");
  } else body = A.groupes.map((g) => { const L = A.items.filter((x) => x.g === g.id && ok(x)); return L.length ? `<h4 class="gh">${esc(g.h)}</h4>${g.tip && !v ? `<p class="art-tip">${esc(g.tip)}</p>` : ""}${L.map(ligne).join("")}` : ""; }).join("");
  return `<button class="read-btn ch-back" data-chback>‹ Droit</button><div class="ch-kick" style="--c:${chapCouleur("droit")}">Droit · ${A.items.length} articles et dates</div>
    <h1 class="ch-t">Mes articles dans l'ordre</h1>
    <p class="lead">Tous les articles de T1 C1 à T2 C2, rangés par texte puis par numéro, avec la majeure prête à recopier. ★ = ceux qui tombent le plus dans les cas : « Mes essentiels » n'affiche qu'eux. Les « hors cours » sont du bonus.</p>
    <div class="chips seg">${ART_VUES.map(([k, t]) => `<button class="chip ${k === v ? "on" : ""}" data-artvue="${k}">${t}</button>`).join("")}</div>
    <div class="chips"><button class="chip ${fch === "★" ? "on" : ""}" data-artch="★">★ Mes essentiels · ${nStar}</button><button class="chip ${fch ? "" : "on"}" data-artch="">Tous</button>${CHS.map((c) => `<button class="chip ${c === fch ? "on" : ""}" data-artch="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <div class="fiches arts" style="--c:${chapCouleur("droit")}">${body || `<p class="lead">Rien dans ce chapitre.</p>`}</div>`;
}

function chapHome() {
  const m = CH_MAT[state.chapMat] ? state.chapMat : "eco", q = norm(state.chapQ || "").trim();
  if (q.length > 1 && !Array.isArray(state.bank)) loadBank();
  const chips = `<div class="chips">${Object.entries(CH_MAT).map(([k, v]) => `<button class="chip ${k === m ? "on" : ""}" style="--c:${chapCouleur(k)}" data-chm="${k}">${v}</button>`).join("")}</div>`;
  const search = `<input id="chapq" class="search" type="search" placeholder="Bibliothèque : Keynes, art. 55, Porter, SMIC, downturn…" value="${esc(state.chapQ || "")}">`;
  if (q.length > 1) return search + chapRecherche(q);
  if (m === "langues") return search + chips + langues();
  const F = state.fiches[m], S = store.get("colleur", {}), E = store.get("erreurs", []).filter((e) => !e.ok).length;
  const cards = F.chapters.map((ch, i) => ({ ch, i })).reverse().map(({ ch, i }, j) => {
    const qs = chapQs(m, ch), su = qs.filter((x) => S[x.id] === "ok").length, p = qs.length ? Math.round((100 * su) / qs.length) : 0;
    return `<a href="#" class="ch-card" data-chopen="${m}.${i}" style="--c:${chapCouleur(m)}"><span class="ch-kick">${ch.k}${j === 0 ? " · dernier chapitre" : ""}</span>
      <b>${ch.title}</b><span class="ch-sub">${ch.sub}</span>${qs.length ? `<span class="ch-bar"><i style="width:${p}%"></i></span><small>${su}/${qs.length} questions du colleur sues</small>` : ""}</a>`;
  }).join("");
  const artCard = m === "droit" ? `<button class="ch-card art-card" data-sub="chap:articles" style="--c:${chapCouleur(m)}"><span class="ch-kick">Tous les chapitres</span><b>Mes articles dans l'ordre</b><span class="ch-sub">Chaque article rangé par numéro, avec sa majeure. Mode test : cacher la majeure, l'article, ou tout sauf un indice.</span></button>` : "";
  return search + chips + artCard + cards + title("Outils") + `<div class="chips wrap">
    <button class="chip" data-sub="chap:revision">Réviser le cours</button>
    <button class="chip" data-revoir-dues>Cartes dues · ${cartesDues().length}</button>
    <button class="chip" data-sub="chap:kholle">🎤 Mode khôlle</button>
    <button class="chip" data-sub="chap:erreurs">📒 Carnet d'erreurs${E ? ` <small>${E}</small>` : ""}</button>
    ${state.mun?.[m]?.length ? `<button class="chip" data-sub="chap:mun">🎯 Munitions <small>${state.mun[m].length}</small></button>` : ""}
    ${m !== "maths" ? `<button class="chip" data-sub="chap:theo">${m === "droit" ? "Toutes les majeures" : "Toutes les théorisations"}</button>` : ""}
    <a class="chip" href="${EPREUVE}" target="_blank" rel="noopener">Épreuve blanche chronométrée</a>
    <button class="chip" data-sub="chap:gardees">Actus gardées · ${Object.keys(store.get("gardees", {})).length}</button>
    <button class="chip" data-goto="actu:exemples">Tous les articles</button></div>`;
}

function chapitres() {
  if (!chapReady()) return loading("Chargement des chapitres…");
  const s = state.sub.chap, m = CH_MAT[state.chapMat] && state.chapMat !== "langues" ? state.chapMat : "eco";
  if (s === "revision") return '<button class="read-btn ch-back" data-chback>‹ Chapitres</button>' + fiches();
  if (s === "kholle" || s === "erreurs") return `<button class="read-btn ch-back" data-chback>‹ Chapitres</button>` + (s === "kholle" ? kholle() : erreurs());
  if (s === "theo") return chapTheo(m);
  if (s === "articles") return articlesPage();
  if (s === "gardees") return gardeesPage();
  if (s === "mun" && state.mun?.[m]) return munPage(m);
  if (state.chapOpen) { const [cm, ci] = state.chapOpen.split("."); return chapPage(cm, +ci); }
  return chapHome();
}

// =====================================================================
//  MINI-JEUX : auteurs, dates, arrêts
// =====================================================================
const JEUX = {
  chrono: { t: "Chrono 60 s", i: "⏱️", d: "Un max de bonnes réponses en 60 secondes. Enchaîne pour gagner des bonus." },
  frise: { t: "Frise", i: "📅", d: "Remets 4 événements dans l'ordre chronologique. 5 manches." },
  paires: { t: "Paires", i: "🧩", d: "Relie 5 auteurs à leur idée, le plus vite possible." },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const jeuPool = () => { const d = state.jeuData; return [...d.auteur.map((x) => ({ ...x, type: "auteur" })), ...d.date.map((x) => ({ ...x, type: "date" }))]; };
function jeuQ() {
  const pool = jeuPool(), it = pick(pool);
  const autres = [...new Set(pool.filter((x) => x.type === it.type && x.r !== it.r).map((x) => x.r))];
  return { it, choix: melange([it.r, ...melange(autres).slice(0, 3)]) };
}
function jeuFrise() {
  const L = melange(state.jeuData.date), out = [];
  for (const x of L) { if (!out.some((y) => y.r === x.r)) out.push(x); if (out.length === 4) break; }
  return { items: out, tap: [] };
}
function jeuPaires() {
  const out = [];
  for (const x of melange(state.jeuData.auteur)) { if (!out.some((y) => y.r === x.r)) out.push(x); if (out.length === 5) break; }
  return { items: out, gauche: melange(out.map((_, i) => i)), droite: melange(out.map((_, i) => i)), ok: [], sel: null, err: 0, debut: Date.now() };
}
function jeuStart(mode) {
  const j = { mode, score: 0, combo: 0, flash: null };
  if (mode === "chrono") { j.end = Date.now() + 60000; j.q = jeuQ(); }
  if (mode === "frise") { j.manche = 1; j.f = jeuFrise(); }
  if (mode === "paires") j.p = jeuPaires();
  state.jeu = j; jeuTick();
}
function jeuFin(score) {
  const j = state.jeu, rec = store.get("jeuRec", {}), m = j.mode;
  const mieux = m === "paires" ? rec[m] === undefined || score < rec[m] : score > (rec[m] || 0);
  if (mieux) { rec[m] = score; store.set("jeuRec", rec); setTimeout(confettis, 150); }
  j.fini = { score, record: mieux }; actif(); clearInterval(state.jeuTimer);
}
const buzz = () => navigator.vibrate?.(90);
function confettis() {
  const c = document.createElement("div"); c.className = "confetti";
  c.innerHTML = Array.from({ length: 60 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .5}s;animation-duration:${1.6 + Math.random()}s;background:hsl(${Math.random() * 360} 90% 60%);transform:rotate(${Math.random() * 360}deg)"></i>`).join("");
  document.body.appendChild(c); setTimeout(() => c.remove(), 3200);
}
function jeuTick() {
  clearInterval(state.jeuTimer);
  state.jeuTimer = setInterval(() => {
    const j = state.jeu;
    if (!j || j.fini || !["chrono", "paires"].includes(j.mode)) return clearInterval(state.jeuTimer);
    const el = document.getElementById("jeu-t");
    if (j.mode === "paires") { if (el) el.textContent = `${Math.floor((Date.now() - j.p.debut) / 1000)} s`; return; }
    const left = Math.max(0, j.end - Date.now());
    if (el) el.textContent = `${Math.ceil(left / 1000)} s`;
    const bar = document.getElementById("jeu-bar"); if (bar) bar.style.width = `${left / 600}%`;
    if (!left) { jeuFin(j.score); if (state.tab === "reviser") render(); }
  }, 200);
}
const fmtRec = (m, v) => v === undefined ? "—" : m === "paires" ? `${v} s` : m === "frise" ? `${v}/5` : `${v} pts`;
const lblQ = (it) => it.type === "auteur" ? "Qui est derrière cette idée ?" : "En quelle année ?";

function jeux() {
  if (!state.jeuData) {
    fetch("data/jeu.json").then((r) => r.json()).then((d) => { state.jeuData = d; render(); }).catch(() => {});
    return loading("Chargement des jeux…");
  }
  const j = state.jeu, rec = store.get("jeuRec", {});
  if (!j) return `<p class="lead">Des parties de 1 à 2 minutes sur les auteurs, les dates et les arrêts de ton cours.</p>
    <div class="jeux">${Object.entries(JEUX).map(([k, x]) => `<button class="jeu-card" data-jeu-go="${k}"><span class="ico">${x.i}</span>
      <span class="txt"><b>${x.t}</b><small>${x.d}</small></span><span class="rec">Record<br><b>${fmtRec(k, rec[k])}</b></span></button>`).join("")}</div>`;
  const info = JEUX[j.mode];
  const head = (droite) => `<div class="jeu-top"><button class="read-btn" data-jeu-quit>✕ Quitter</button><b>${info.i} ${info.t}</b><span id="jeu-t">${droite}</span></div>`;
  if (j.fini) return head("") + `<div class="final"><div class="kicker">${j.fini.record ? "🏆 Nouveau record !" : "Partie terminée"}</div>
      <b>${fmtRec(j.mode, j.fini.score)}</b><div class="trad">Record : ${fmtRec(j.mode, rec[j.mode])}</div></div>
      ${j.revoir?.length ? title("À retenir") + j.revoir.slice(-6).map((x) => `<div class="block"><p><b>${esc(x.r)}</b> · ${esc(x.q)}</p></div>`).join("") : ""}
      <div class="flash-btns">${bigBtn("Rejouer", `data-jeu-go="${j.mode}"`)}${bigBtn("Autres jeux", "data-jeu-quit")}</div>`;
  const flash = j.flash ? `<div class="jeu-flash ${j.flash.ok ? "ok" : "ko"}">${esc(j.flash.t)}</div>` : `<div class="jeu-flash"></div>`;

  if (j.mode === "chrono") {
    const left = Math.max(0, j.end - Date.now());
    return head(`${Math.ceil(left / 1000)} s`) + `<div class="progress" style="padding:10px 14px"><div class="row"><span>${j.score} pts</span><span>${j.combo >= 2 ? `🔥 série de ${j.combo}` : ""}</span></div>
      <div class="track"><div class="fill" id="jeu-bar" style="width:${left / 600}%"></div></div></div>${flash}
      <div class="q"><div class="meta"><span class="pill" style="--c:${RUB[j.q.it.m]?.c || "var(--accent)"}">${lblQ(j.q.it)}</span></div>
      <p class="qt">${esc(j.q.it.q)}</p>${j.q.choix.map((c, i) => `<button class="choice" data-jeu-c="${i}">${esc(c)}</button>`).join("")}</div>`;
  }
  if (j.mode === "frise") {
    const f = j.f, done = f.tap.length === 4, bon = [...f.items].sort((a, b) => a.r - b.r);
    return head(`Manche ${j.manche}/5`) + `<p class="lead">Touche les événements du <b>plus ancien</b> au <b>plus récent</b>.</p>
      <div class="q">${(done ? f.tap.map((i) => f.items[i]) : f.items).map((x, k) => {
        const i = f.items.indexOf(x), pos = f.tap.indexOf(i);
        const cls = done ? (bon[k] === x ? "ok" : "ko") : "";
        return `<button class="choice frise ${cls}" data-jeu-f="${i}" ${pos >= 0 ? "disabled" : ""}><span class="num">${pos >= 0 ? pos + 1 : ""}</span>${esc(x.q)}${done ? ` <b>· ${x.r}</b>` : ""}</button>`; }).join("")}
      ${done ? `<div class="expl"><b>${f.tap.every((i, k) => f.items[i] === bon[k]) ? "✓ Parfait !" : "✗ Bon ordre :"}</b> ${bon.map((x) => x.r).join(" → ")}</div>${bigBtn(j.manche < 5 ? "Manche suivante" : "Voir mon score", "data-jeu-next")}` : ""}</div>`;
  }
  const p = j.p;
  return head(`${Math.floor((Date.now() - p.debut) / 1000)} s`) + `<p class="lead">Touche un auteur, puis son idée. Chaque erreur coûte 5 s.${p.err ? ` Erreurs : <b>${p.err}</b>` : ""}</p>${flash}
    <div class="paires"><div>${p.gauche.map((i) => `<button class="choice ${p.ok.includes(i) ? "ok" : ""} ${p.sel === i ? "sel" : ""}" data-jeu-pl="${i}" ${p.ok.includes(i) ? "disabled" : ""}>${esc(p.items[i].r)}</button>`).join("")}</div>
    <div>${p.droite.map((i) => `<button class="choice small ${p.ok.includes(i) ? "ok" : ""}" data-jeu-pr="${i}" ${p.ok.includes(i) ? "disabled" : ""}>${esc(p.items[i].q)}</button>`).join("")}</div></div>`;
}

function jeuClick(el) {
  const j = state.jeu, d = el.dataset;
  if (d.jeuGo !== undefined) { jeuStart(d.jeuGo); scrollTo(0, 0); return render(); }
  if (d.jeuQuit !== undefined) { state.jeu = null; clearInterval(state.jeuTimer); return render(); }
  if (!j || j.fini) return;
  const revoir = (it) => (j.revoir ||= []).push(it);
  if (d.jeuC !== undefined && j.mode === "chrono") {
    const c = j.q.choix[+d.jeuC], it = j.q.it;
    if (c === it.r) { j.combo++; const gain = 1 + Math.floor(j.combo / 3); j.score += gain; j.flash = { ok: true, t: `✓ +${gain}${gain > 1 ? " (bonus série)" : ""}` }; }
    else { j.combo = 0; j.flash = { ok: false, t: `✗ C'était ${it.r}` }; revoir(it); buzz(); }
    j.q = jeuQ(); return keep();
  }
  if (d.jeuF !== undefined && j.mode === "frise") {
    const f = j.f; if (f.tap.length < 4 && !f.tap.includes(+d.jeuF)) f.tap.push(+d.jeuF);
    if (f.tap.length === 4) {
      const bon = [...f.items].sort((a, b) => a.r - b.r);
      if (f.tap.every((i, k) => f.items[i] === bon[k])) j.score++; else bon.forEach(revoir);
    }
    return keep();
  }
  if (d.jeuNext !== undefined && j.mode === "frise") { if (j.manche >= 5) jeuFin(j.score); else { j.manche++; j.f = jeuFrise(); } return keep(); }
  if (j.mode === "paires") {
    const p = j.p;
    if (d.jeuPl !== undefined) { p.sel = +d.jeuPl; j.flash = null; return keep(); }
    if (d.jeuPr !== undefined) {
      if (p.sel === null) { j.flash = { ok: false, t: "Choisis d'abord un auteur à gauche" }; return keep(); }
      if (p.sel === +d.jeuPr) { p.ok.push(p.sel); j.flash = { ok: true, t: `✓ ${p.items[p.sel].r}` }; }
      else { p.err++; buzz(); j.flash = { ok: false, t: "✗ Raté, +5 s" }; revoir(p.items[p.sel]); }
      p.sel = null;
      if (p.ok.length === p.items.length) jeuFin(Math.round((Date.now() - p.debut) / 1000) + 5 * p.err);
      return keep();
    }
  }
}

// =====================================================================
//  LANGUES
// =====================================================================
const FLAG = { en: "🇬🇧 English", es: "🇪🇸 Español" };
const langChips = () => `<div class="chips">${["en", "es"].map((l) => `<button class="chip ${state.lang === l ? "on" : ""}" data-lang="${l}">${FLAG[l]}</button>`).join("")}</div>`;

function trous() {
  const ed = state.ed, l = state.lang, t0 = ed?.langues?.trous?.[l];
  // l'IA écrit parfois "texto" (espagnol) au lieu de "texte"
  const t = t0 && { ...t0, texte: t0.texte || t0.texto || t0.text || "" };
  if (!t || !t.texte || !Array.isArray(t.blancs)) return langChips() + loading("Les textes à trous arrivent avec la prochaine édition du matin.");
  const key = `trous:${ed.date}:${l}`, rep = store.get(key, {});
  const texte = esc(t.texte).replace(/\{(\d+)\}/g, (_, n) => {
    const i = +n - 1, b = t.blancs[i]; if (!b) return "___";
    const a = rep[i];
    return a === undefined ? `<span class="blank">(${n}) ____</span>` : `<span class="blank ${a === b.bonne ? "ok" : "ko"}">${esc(b.choix[b.bonne])}</span>`;
  });
  // la phrase qui contient le blanc n, affichée juste au-dessus de ses choix
  const phrases = t.texte.match(/[^.!?]+[.!?]*["»”]?\s*/g) || [t.texte];
  const phrase = (n) => esc((phrases.find((p) => p.includes(`{${n}}`)) || "").trim()).replace(/\{(\d+)\}/g, (_, m) => {
    const b = t.blancs[+m - 1]; if (+m === n) return `<span class="blank">(${n}) ____</span>`;
    return b && rep[+m - 1] !== undefined ? esc(b.choix[b.bonne]) : `(${m}) ___`;
  });
  const score = t.blancs.filter((b, i) => rep[i] === b.bonne).length, fini = Object.keys(rep).length === t.blancs.length;
  return langChips() + `<p class="lead">Choisis le bon mot pour chaque blanc. Le texte s'inspire d'un vrai article du jour.</p>
    <div class="q lang-text">${texte}</div>
    ${fini ? `<div class="final"><div class="kicker">Score</div><b>${score}/${t.blancs.length}</b></div>` : ""}
    ${t.blancs.map((b, i) => { const a = rep[i], done = a !== undefined;
      return `<div class="trou"><span class="n">${i + 1}</span>${done ? "" : `<p class="lang-text" style="margin:2px 0 8px">${phrase(i + 1)}</p>`}<div class="chips wrap">${b.choix.map((c, j) =>
        `<button class="chip ${done && j === b.bonne ? "good" : ""} ${done && j === a && a !== b.bonne ? "bad" : ""}" data-trou="${i}" data-c="${j}" ${done ? "disabled" : ""}>${esc(c)}</button>`).join("")}</div>
        ${done ? `<div class="trad">${esc(b.explication)}</div>` : ""}</div>`; }).join("")}`;
}

function pieges() {
  const ed = state.ed, list = (ed?.langues?.pieges || []).map((q, i) => ({ ...q, i })).filter((q) => q.langue === state.lang);
  if (!list.length) return langChips() + loading("Les questions de grammaire arrivent avec la prochaine édition.");
  const rep = store.get("pieges", {})[ed.date] || {};
  return langChips() + `<p class="lead">Grammaire, faux-amis, prépositions : les erreurs qui coûtent des points.</p>` +
    list.map((q) => qcm(q, rep[q.i], `data-piege="${q.i}"`, "var(--monde)")).join("");
}

function vocab() {
  return flashUI("vocab", langChips() + `<p class="lead">Le vocabulaire des concours et les mots de l'actu, en révision espacée. 8 mots nouveaux par jour maximum.</p>`);
}

function langues() {
  const s = state.sub.langues, wd = wdIdx(today());
  if (s === "vocab" && !Array.isArray(state.bank)) loadBank();
  const body = s === "vocab" ? vocab() : s === "mun" ? munLangues() : !state.ed ? loading("Pas d'édition disponible.") : s === "pieges" ? pieges() : trous();
  const seanceTxt = wd === 0 ? "Lundi soir : anglais, 25 min." : wd === 3 ? "Jeudi soir : espagnol, 20 min." : "Séances : anglais le lundi soir (25 min), espagnol le jeudi soir (20 min).";
  return subtabs("langues", { vocab: "Vocabulaire", trous: "Texte à trous", pieges: "Grammaire", mun: "🎯 Munitions" }) +
    `<p class="lead"><b style="color:var(--ink)">${seanceTxt}</b> Dans l'ordre : vocabulaire d'abord, puis le texte à trous, puis la grammaire s'il te reste du temps.</p>` + body;
}

// =====================================================================
//  MOI : agenda, notes, stats, sauvegarde
// =====================================================================
const TYPES = ["DS", "Khôlle", "Concours blanc", "Devoir maison", "Autre"];
const MATS_AG = { eco: "Économie", droit: "Droit", mgmt: "Management", maths: "Maths", en: "Anglais", es: "Espagnol", cg: "Culture générale" };

function agenda() {
  const ev = store.get("agenda", []).sort((a, b) => a.date.localeCompare(b.date));
  const fut = ev.filter((e) => e.date >= today()), past = ev.filter((e) => e.date < today()).reverse();
  const line = (e, p) => `<div class="ev"><div><b>${esc(e.type)} · ${esc(MATS_AG[e.matiere] || "")}</b>${e.titre ? ` — ${esc(e.titre)}` : ""}
      <div class="trad">${fmtDate(e.date, { weekday: "short", day: "numeric", month: "short" })}${p ? "" : ` · ${daysUntil(e.date) === 0 ? "aujourd'hui" : "J-" + daysUntil(e.date)}`}</div></div>
      ${p ? `<input class="note" type="number" inputmode="decimal" min="0" max="20" step="0.25" placeholder="/20" value="${e.note ?? ""}" data-note="${e.id}">` : ""}
      ${p ? `<button class="read-btn" data-lacune-agenda="${esc(e.id)}">À revoir</button>` : ""}
      <button class="read-btn" data-del="${e.id}">✕</button></div>`;
  return title("Ajouter un DS ou une khôlle") + `
    <div class="form">
      <input id="ev-date" type="date" class="search" value="${addDays(7)}">
      <select id="ev-type" class="search">${TYPES.map((t) => `<option>${t}</option>`).join("")}</select>
      <select id="ev-mat" class="search">${Object.entries(MATS_AG).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      <input id="ev-titre" class="search" maxlength="60" placeholder="Chapitre (facultatif)">
    </div>
    ${bigBtn("Ajouter", 'id="ev-add"')}
    ${title("À venir", `${fut.length}`)}${fut.map((e) => line(e)).join("") || `<p class="lead">Rien de prévu. Ajoute tes DS et khôlles pour voir le compte à rebours sur l'accueil.</p>`}
    ${past.length ? title("Passés : entre ta note") + past.slice(0, 20).map((e) => line(e, true)).join("") : ""}`;
}

function stats() {
  if (!chapReady()) return loading();
  const S = store.get("colleur", {}), E = store.get("erreurs", []);
  const notes = {}; store.get("agenda", []).forEach((e) => { if (e.note !== undefined && e.note !== "") (notes[e.matiere] ||= []).push(+e.note); });
  const parMat = ["eco", "droit", "mgmt", "maths"].map((m) => {
    const qs = (state.fiches[m]?.chapters || []).flatMap((ch) => chapQs(m, ch)), su = qs.filter((q) => S[q.id] === "ok").length, p = qs.length ? Math.round((100 * su) / qs.length) : 0;
    return [m, su, qs.length, p];
  });
  const totSu = parMat.reduce((a, x) => a + x[1], 0);
  return `<div class="stats">
      <div class="stat"><b>${serieJours()}</b><span>jours d'affilée</span></div>
      <div class="stat"><b>${totSu}</b><span>questions du colleur sues</span></div>
      <div class="stat"><b>${E.filter((e) => !e.ok).length}</b><span>erreurs à revoir</span></div>
      <div class="stat"><b>${E.filter((e) => e.ok).length}</b><span>erreurs maîtrisées</span></div>
    </div>
    ${title("Questions du colleur par matière")}<div class="bars">${parMat.map(([m, su, n, p]) => `<div class="bar" style="--c:${chapCouleur(m)}">${CH_MAT[m]} — ${su}/${n} (${p}%)<div class="track"><div class="fill" style="width:${p}%"></div></div></div>`).join("")}</div>
    ${Object.keys(notes).length ? title("Moyennes (notes de l'agenda)") + `<table class="hist">${Object.entries(notes).map(([m, l]) =>
      `<tr><td>${MATS_AG[m] || m} · ${l.length} note${l.length > 1 ? "s" : ""}</td><td><b>${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2).replace(".", ",")}</b>/20</td></tr>`).join("")}</table>` : ""}
    ${E.length ? title("Carnet d'erreurs") + `<table class="hist">${Object.entries(MAT_ERR).filter(([k]) => E.some((e) => e.m === k)).map(([k, v]) => `<tr><td>${v}</td><td>${E.filter((e) => e.m === k && !e.ok).length} à revoir · ${E.filter((e) => e.m === k && e.ok).length} maîtrisées</td></tr>`).join("")}</table>` : ""}`;
}

function reglages() {
  return title("Objectif aux écrits") + `<p class="lead">Moyenne pondérée visée (ESCP : vise 14 et plus).</p>
    <input id="objectif" type="number" inputmode="decimal" min="8" max="20" step="0.5" class="search" value="${store.get("objectif", 14)}">
    ${title("Date des écrits")}<p class="lead">Sert au compte à rebours de l'accueil.</p>
    <input id="concours" type="date" class="search" value="${store.get("concours", "2028-04-12")}">
    ${title("Sauvegarde")}<p class="lead">Ta progression est enregistrée sur ce téléphone. Exporte-la de temps en temps et garde-la dans une note.</p>
    <p><button class="read-btn" data-import-bilan>Importer un bilan</button> <button class="read-btn" id="export">Exporter</button> <button class="read-btn" id="import">Importer</button></p>`;
}

// Tableau de bord : où j'en suis, en une page. Pas de mosaïque : des chiffres, des barres fines, des listes.
function tableau() {
  if (!chapReady()) return loading();
  const agenda = store.get("agenda", []), bilans = store.get("bilans", []), lacunes = Object.values(store.get("lacunes", {}));
  const objectif = +store.get("objectif", 14), chaps = chapitresMaitrise();
  const notesDe = (m) => [...agenda.filter((e) => e.matiere === m && Number.isFinite(e.note)).map((e) => e.note), ...bilans.filter((b) => b.m === m && Number.isFinite(b.note)).map((b) => b.note)];
  const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  const MATS = ["mgmt", "eco", "droit", "maths", "en", "es", "cg"];
  const lignes = MATS.map((m) => {
    const notes = notesDe(m), cs = chaps.filter((c) => c.m === m), vus = cs.filter((c) => c.maitrise != null);
    return { m, moy: moy(notes), n: notes.length, coef: COEF[m], maitrise: vus.length ? moy(vus.map((c) => c.maitrise)) : null, faibles: cs.filter((c) => c.maitrise == null || c.maitrise < 0.5).length, total: cs.length };
  });
  const notees = lignes.filter((l) => l.moy != null), poids = notees.reduce((a, l) => a + l.coef, 0);
  const moyEcoles = poids ? notees.reduce((a, l) => a + l.moy * l.coef, 0) / poids : null;
  const f = (x) => x == null ? "–" : x.toFixed(1).replace(".", ",");
  const ech = [...agenda.filter((e) => e.date >= today()).map((e) => ({ date: e.date, t: `${e.type} · ${MATS_AG[e.matiere] || ""}${e.titre ? " · " + e.titre : ""}` })),
    ...prochains(21, (e) => e.type === "kholle").map((e) => ({ date: e.date, t: `Khôlle · ${e.m}` }))].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const faibles = chaps.filter((c) => c.maitrise == null || c.maitrise < 0.5).sort((a, b) => (COEF[b.m] * (1 - (b.maitrise ?? 0.3))) - (COEF[a.m] * (1 - (a.maitrise ?? 0.3)))).slice(0, 6);
  const recur = lacunes.filter((l) => l.etat !== "verifiee").sort((a, b) => b.n - a.n).slice(0, 5);
  const srs = store.get("srs", {}), revues = Object.keys(srs).length, solides = Object.values(srs).filter((x) => x.int >= 21).length;
  const ETAT = { detectee: "à reprendre", fiche: "fiche créée", exercee: "à vérifier à J+7" };
  return `<section class="tdb">
    <div class="tdb-hero"><div><div class="kicker">Moyenne pondérée écoles</div><div class="tdb-big">${f(moyEcoles)}<small>/20</small></div></div>
      <div class="tdb-obj"><span>Objectif</span><b>${f(objectif)}</b><span>${moyEcoles == null ? "Entre tes notes dans l'agenda" : moyEcoles >= objectif ? "Au-dessus : garde le rythme" : `Il manque ${f(objectif - moyEcoles)} pt`}</span></div></div>
    <p class="lead">Pondérée par les coefficients moyens des écoles du top 10 ECT (management 6,7 · éco-droit 5,7 · maths 5,6…), sur tes notes de DS, de khôlles et de bilans.</p>
    ${title("Par matière", "moyenne · maîtrise")}
    <div class="tdb-rows">${lignes.filter((l) => l.total || l.n).map((l) => `<div class="tdb-row" style="--c:${COUL_M(l.m)}">
      <div class="tdb-name"><b>${MATS_AG[l.m]}</b><small>coef ${l.m === "eco" || l.m === "droit" ? "5,7 (éco-droit)" : String(l.coef).replace(".", ",")}${l.total ? ` · ${l.total - l.faibles}/${l.total} chapitres solides` : ""}</small></div>
      <div class="tdb-bar" title="Maîtrise"><i style="width:${Math.round((l.maitrise ?? 0) * 100)}%"></i></div>
      <div class="tdb-num">${f(l.moy)}<small>${l.maitrise == null ? "maîtrise –" : "maîtrise " + Math.round(l.maitrise * 100) + " %"}</small></div></div>`).join("")}</div>
    ${title("Prochaines échéances")}${ech.map((e) => `<div class="tdb-li"><span>${esc(e.t)}</span><small>${quand(e.date)}</small></div>`).join("") || `<p class="lead">Rien dans les trois semaines. Ajoute tes DS dans l'agenda.</p>`}
    ${title("Chapitres à reprendre", "par impact")}${faibles.map((c) => `<a href="#" class="tdb-li" data-goto="chap:page:${c.m}.${c.i}"><span><b style="color:${COUL_M(c.m)}">${MATS_AG[c.m]}</b> ${esc(c.ch)} · ${esc(c.titre)}</span><small>${c.maitrise == null ? "jamais travaillé" : Math.round(c.maitrise * 100) + " %"}</small></a>`).join("") || `<p class="lead">Tous tes chapitres tiennent.</p>`}
    ${title("Erreurs récurrentes", `${lacunes.filter((l) => l.etat !== "verifiee").length} ouvertes`)}${recur.map((l) => `<div class="tdb-li"><span><b style="color:${COUL_M(l.m)}">${MATS_AG[l.m] || l.m}</b> ${esc(l.notion)}</span><small>${l.n > 1 ? `${l.n} fois · ` : ""}${ETAT[l.etat] || ""}</small></div>`).join("") || `<p class="lead">Aucune lacune ouverte.</p>`}
    ${title("Travail")}
    <div class="tdb-stats"><div><b>${serieJours()}</b><span>jours d'affilée</span></div><div><b>${cartesDues().length}</b><span>cartes dues</span></div><div><b>${solides}/${revues}</b><span>cartes solides</span></div><div><b>${bilans.filter((b) => b.outil === "kholle").length}</b><span>khôlles IA</span></div><div><b>${lacunes.filter((l) => l.etat === "verifiee").length}</b><span>lacunes vérifiées</span></div></div>
    <p class="lead" style="margin-top:14px">Classement : l'appli n'a pas accès à Pronote. Note ton rang dans le titre d'un DS de l'agenda si tu veux le suivre.</p>
  </section>` + stats();
}

function moi() {
  if (!["tdb", "agenda", "reglages"].includes(state.sub.moi)) state.sub.moi = "tdb"; // l'ancien onglet « Statistiques » est dans le tableau de bord
  const s = state.sub.moi;
  if (!Array.isArray(state.cards)) loadCards();
  return subtabs("moi", { tdb: "Tableau de bord", agenda: "Agenda et notes", reglages: "Réglages" }) +
    (s === "reglages" ? reglages() : s === "agenda" ? agenda() : tableau());
}

// =====================================================================
//  RENDU
// =====================================================================
function render() {
  const v = $("#view"), ed = state.ed;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === state.tab));
  if (document.body.dataset.tab !== state.tab) { document.body.dataset.tab = state.tab; if (!matchMedia("(prefers-reduced-motion: reduce)").matches) v.animate?.([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" }); }
  $("#dateline").textContent = ed ? fmtDate(ed.date + "T12:00", { weekday: "long", day: "numeric", month: "long" }) : "Édition à venir";
  $("#ticker").innerHTML = ed ? [...ACTU.map((k) => `${RUB[k].court} <b>${Math.min(1, (ed.rubriques?.[k] || []).length)}</b>`),
    `Quiz <b>${(ed.quiz || []).length}</b>`, `MàJ <b>${fmtHour(ed.genere_le)}</b>`].map((s) => `<span>${s}</span>`).join("") : "";
  const needsEd = state.tab === "actu";
  if (needsEd && !ed) { v.innerHTML = `<div class="empty"><h2>Pas encore d'édition</h2><p>La prochaine édition sera publiée vers 6 h.</p></div>`; return; }
  v.innerHTML = { auj: aujourdhui, chap: chapitres, actu, moi }[state.tab]();
  renderTex();
  mxAfter();
}
// Formules de maths « comme sur un poly » (KaTeX, chargé seulement quand il y a des formules)
let katexP = null;
const TEX_OPTS = { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], throwOnError: false };
const loadScript = (src) => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
function renderTex() {
  const els = document.querySelectorAll("#view .tex");
  if (!els.length) return;
  if (window.renderMathInElement) return els.forEach((el) => window.renderMathInElement(el, TEX_OPTS));
  if (katexP) return;
  const K = "vendor/katex/"; // KaTeX 0.16.11 (licence MIT), copié dans le dépôt pour marcher hors connexion
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = K + "katex.min.css"; document.head.appendChild(l);
  katexP = loadScript(K + "katex.min.js").then(() => loadScript(K + "auto-render.min.js")).then(renderTex).catch(() => { katexP = null; });
}
const goTo = (tab, sub, x) => {
  if (tab !== "auj") state.revisionDue = false;
  // anciennes adresses (onglets Réviser et Langues) -> onglet Chapitres
  if (tab === "reviser") { tab = "chap"; sub = ["kholle", "erreurs"].includes(sub) ? sub : ""; if (!sub) x = undefined; }
  if (tab === "langues") { state.chapMat = "langues"; store.set("chapMat", "langues"); if (sub) { state.sub.langues = sub; store.set("subs", state.sub); } if (x) { state.lang = x; store.set("lang", x); } tab = "chap"; sub = ""; x = undefined; }
  if (tab === "chap") { state.chapOpen = null; state.chapQ = ""; }
  if (tab === "chap" && sub === "page") { state.chapOpen = x; const cm = x.split(".")[0]; state.chapMat = cm; store.set("chapMat", cm); sub = ""; x = undefined; }
  if (x !== undefined) {
    if (sub === "cours") { state.coursMat = x; store.set("coursMat", x); state.coursQ = ""; }
    if (sub === "fiches") state.ficheMat = x;
    if (sub === "entrainement") { const [t, q] = x.split("="); state.trainSub = t; if (q) state.qcmId = q; }
    if (sub === "kholle") { state.khMat = x; if (state.kh?.m !== x) state.kh = null; }
    if (sub === "erreurs") { state.errMode = x; state.relIdx = 0; state.relShow = false; }
  }
  state.tab = tab; store.set("tab", tab);
  if (sub) { state.sub[tab] = sub; store.set("subs", state.sub); }
  state.showBack = false; render(); scrollTo(0, 0);
};
const keep = () => { const y = scrollY; render(); scrollTo(0, y); };

// =====================================================================
//  ÉVÉNEMENTS
// =====================================================================
$("#tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) goTo(b.dataset.tab); };

$("#view").addEventListener("click", (e) => {
  const t = e.target, at = (a) => t.closest(`[${a}]`);
  let el;
  if ((el = at("data-kholle-v2"))) { navigator.clipboard?.writeText(codeKholle(el.dataset.kholleV2, el.dataset.khCh)).catch(() => {}); return; }
  if (at("data-revoir-dues")) { state.revisionDue = "dues"; return goTo("auj"); }
  if ((el = at("data-carte-erreur"))) {
    const e = store.get("erreurs", []).find(x => x.id === el.dataset.carteErreur);
    if (!e) return;
    const id = cleNotion(e.m, (e.chap || "").split(" · ")[0], e.erreur);
    state.cible = "erreur:" + store.get("lacunes", {})[id]?.erreurId;
    state.revisionDue = "cible";
    return goTo("auj");
  }
  if (at("data-fin-dues")) { state.revisionDue = false; return goTo("auj"); }
  if (at("data-fermer-bilan")) { state.messageBilan = ""; return render(); }
  if (at("data-import-bilan")) {
    const texte = prompt("Colle le code ou le lien de ton bilan.");
    if (texte) recevoirBilan(texte);
    return;
  }
  if ((el = at("data-lacune-agenda"))) {
    const ev = store.get("agenda", []).find(x => x.id === el.dataset.lacuneAgenda);
    const notion = prompt("Quel point dois-tu revoir ?")?.trim();
    if (ev && notion) {
      addErreur({ m:ev.matiere, chap:ev.titre || "", erreur:notion, correction:"Reprends la correction de cette épreuve.",
        source:ev.type.toLowerCase().includes("kh") ? "kholle" : "ds" });
      return goTo("auj");
    }
    return;
  }
  if ((el = at("data-dispo"))) {
    state.dispo = Number(el.dataset.dispo);
    keep();
    return $(".dispo [aria-pressed=true]").focus({ preventScroll: true });
  }
  if ((el = at("data-now"))) {
    const [tab, sub, x] = el.dataset.now.split(":");
    if (tab === "dues" || tab === "cible") {
      state.cible = "erreur:" + el.dataset.errorId;
      state.revisionDue = tab;
      return goTo("auj");
    }
    if (tab === "chap") state.sub.chap = "";
    if (sub === "erreurs") state.errMat = "";
    goTo(tab, sub, x);
    if (sub === "erreurs") {
      const index = store.get("erreurs", []).filter(e => !e.ok).findIndex(e => e.id === el.dataset.errorId);
      state.relIdx = Math.max(0, index);
      render();
    }
    if (sub === "page") $(el.dataset.oral === "true" ? "#ch-col" : "#ch-not")?.scrollIntoView();
    return;
  }


  if ((el = at("data-tick"))) {
    e.preventDefault(); const all = store.get("todo", {}), d = (all[today()] ||= {}), k = el.dataset.tick;
    d[k] = !d[k]; Object.keys(all).sort().slice(0, -30).forEach((x) => delete all[x]); store.set("todo", all); actif(); return keep();
  }
  if ((el = at("data-goto"))) { e.preventDefault(); const [tab, sub, x] = el.dataset.goto.split(":"); return goTo(tab, sub, x); }
  if ((el = at("data-mx"))) { e.preventDefault(); if (mxClick(el) === "top") { render(); scrollTo(0, 0); } else keep(); return; }
  // chapitres
  if ((el = at("data-chm"))) { state.chapMat = el.dataset.chm; store.set("chapMat", state.chapMat); state.chapOpen = null; return render(); }
  if ((el = at("data-chopen"))) { e.preventDefault(); state.chapOpen = el.dataset.chopen; state.chapQ = ""; state.sub.chap = ""; const cm = state.chapOpen.split(".")[0]; state.chapMat = cm; store.set("chapMat", cm); render(); return scrollTo(0, 0); }
  if (at("data-chback")) { if (state.sub.chap) { state.sub.chap = ""; store.set("subs", state.sub); } else state.chapOpen = null; render(); return scrollTo(0, 0); }
  if ((el = at("data-chjump"))) { e.preventDefault(); document.getElementById(el.dataset.chjump)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if ((el = at("data-colq"))) {
    const S = store.get("colleur", {}), id = el.dataset.colq, ok = el.dataset.v === "ok", q = (state.oral || []).find((x) => x.id === id); S[id] = ok ? "ok" : "ko"; store.set("colleur", S); actif();
    if (q) { const [cm, ci] = (state.chapOpen || "").split("."), ch = state.fiches?.[cm]?.chapters[+ci];
      if (!ok) addErreur({ m: q.m, chap: ch ? `${ch.k} · ${ch.title}` : q.ch, erreur: q.q, correction: q.rep, src: `oral:${id}` });
      else { const L = store.get("erreurs", []), x = L.find((y) => y.src === `oral:${id}`); if (x) { x.ok = true; store.set("erreurs", L); } } }
    const qs = [...document.querySelectorAll(".ch-q")], d = el.closest(".ch-q"), nx = qs[qs.indexOf(d) + 1];
    state.chapQ1 = nx && !nx.dataset.s ? nx.querySelector("[data-colq]")?.dataset.colq : null; return keep();
  }
  if ((el = at("data-colreset"))) { const [cm, ci] = el.dataset.colreset.split("."), S = store.get("colleur", {}); chapQs(cm, state.fiches[cm].chapters[+ci]).forEach((q) => delete S[q.id]); store.set("colleur", S); return keep(); }
  if ((el = at("data-chkh"))) {
    const [cm, ci] = el.dataset.chkh.split("."), ch = state.fiches[cm].chapters[+ci];
    const list = melange(khPool(cm).filter((x) => String(x.chNom || "").startsWith(ch.k))).slice(0, 10);
    state.khMat = cm; state.kh = { m: cm, list, i: 0, ok: 0, rates: [], show: false }; state.sub.chap = "kholle"; render(); return scrollTo(0, 0);
  }
  if ((el = at("data-sub"))) { const [tab, sub] = el.dataset.sub.split(":"); state.sub[tab] = sub; store.set("subs", state.sub); if (sub === "erreurs") state.errMode = ""; state.showBack = false; render(); if (sub === "revision") scrollTo(0, 0); return; }
  if ((el = at("data-pday"))) { state.planDay = +el.dataset.pday; return keep(); }
  if ((el = at("data-pweek"))) { // le dimanche, « › » ouvre directement le lundi suivant
    const wk = (state.planWeek || 0) + +el.dataset.pweek; state.planWeek = wk;
    state.planDay = wk === 0 ? wdIdx(today()) : +el.dataset.pweek > 0 ? 0 : 6; return keep();
  }
  // fiches de cours
  if ((el = at("data-cmat"))) { state.coursMat = el.dataset.cmat; store.set("coursMat", state.coursMat); state.coursQ = ""; return render(); }
  if (at("data-cth")) { store.set("coursTh", !store.get("coursTh", false)); return keep(); }
  if ((el = at("data-dvue"))) { store.set("droitVue", el.dataset.dvue); state.coursQ = ""; return render(); }
  if ((el = at("data-artvue"))) { store.set("artVue", el.dataset.artvue); state.artShown = {}; return keep(); }
  if ((el = at("data-artch"))) { state.artCh = el.dataset.artch; state.artShown = {}; return keep(); }
  if (at("data-artmel")) { state.artOrdre = null; state.artShown = {}; return keep(); }
  if ((el = at("data-art")) && store.get("artVue", "")) { state.artShown[el.dataset.art] = !state.artShown[el.dataset.art]; return keep(); }
  if (at("data-crev")) { store.set("coursRev", !store.get("coursRev", false)); return keep(); }
  if ((el = at("data-it")) && el.closest(".fiches.rev") && !t.closest("summary")) { el.classList.toggle("shown"); return; }
  // carnet d'erreurs
  if ((el = at("data-er-mode"))) { state.errMode = el.dataset.erMode; state.relIdx = 0; state.relShow = false; scrollTo(0, 0); return render(); }
  if (at("data-er-restart")) { state.relIdx = 0; state.relShow = false; return render(); }
  if (at("data-rel-show")) {
    const e = store.get("erreurs", []).filter(x => !x.ok && (!state.errMat || x.m === state.errMat))[state.relIdx || 0];
    if (e) {
      const id = cleNotion(e.m, (e.chap || "").split(" · ")[0], e.erreur);
      store.set("lacunes", avancerLacune(store.get("lacunes", {}), id, "fiche", today()));
    }
    state.relShow = true;
    return keep();
  }
  if ((el = at("data-rel"))) {
    if (el.dataset.rel === "1") { const L = store.get("erreurs", []), f = state.errMat || "", e2 = L.filter((x) => !x.ok && (!f || x.m === f))[state.relIdx || 0]; if (e2) { e2.ok = true; store.set("erreurs", L); } }
    else state.relIdx = (state.relIdx || 0) + 1;
    state.relShow = false; actif(); return render();
  }
  if ((el = at("data-er-mat"))) { state.errMat = el.dataset.erMat; return keep(); }
  if (at("data-er-all")) { state.errAll = !state.errAll; return keep(); }
  if ((el = at("data-er-edit"))) { state.errEdit = el.dataset.erEdit; scrollTo(0, 0); return render(); }
  if ((el = at("data-er-ok"))) { const L = store.get("erreurs", []), x = L.find((y) => y.id === el.dataset.erOk); if (x) { x.ok = !x.ok; store.set("erreurs", L); } return keep(); }
  if ((el = at("data-er-del"))) { if (!confirm("Supprimer cette erreur du carnet ?")) return; store.set("erreurs", store.get("erreurs", []).filter((y) => y.id !== el.dataset.erDel)); return keep(); }
  if (t.id === "er-cancel") { state.errEdit = null; return render(); }
  if (t.id === "er-save") {
    const v = { m: $("#er-m").value, chap: $("#er-chap").value.trim(), erreur: $("#er-err").value.trim(), correction: $("#er-cor").value.trim(), pourquoi: $("#er-pq").value.trim() };
    if (!v.erreur || !v.correction) return alert("Écris au moins l'erreur et la correction.");
    const L = store.get("erreurs", []), x = state.errEdit && L.find((y) => y.id === state.errEdit);
    if (x) Object.assign(x, v); else L.unshift({ id: Date.now().toString(36), date: today(), n: 1, ...v });
    store.set("erreurs", L); state.errEdit = null; actif(); return render();
  }
  // mode khôlle
  if ((el = at("data-khm"))) { state.khMat = el.dataset.khm; state.kh = null; return render(); }
  if ((el = at("data-khc"))) { const m = state.khMat || state.kh?.m, L = state.khCh?.[m]; if (L) { const k = el.dataset.khc, i = L.indexOf(k); i >= 0 ? L.splice(i, 1) : L.push(k); } return keep(); }
  if (at("data-kh-start")) { khStart(); scrollTo(0, 0); return render(); }
  if (at("data-kh-quit")) { state.kh = null; return render(); }
  if (at("data-kh-flip")) { state.kh.show = true; return keep(); }
  if ((el = at("data-kh-grade"))) { khGrade(el.dataset.khGrade === "1"); return render(); }
  if ((el = at("data-fmat"))) { state.ficheMat = el.dataset.fmat; state.showBack = false; return render(); }
  if ((el = at("data-vlang"))) { state.vocabLang = el.dataset.vlang; state.showBack = false; return render(); }
  if ((el = at("data-lang"))) { state.lang = el.dataset.lang; store.set("lang", state.lang); return render(); }
  if ((el = at("data-flip"))) { state.carteVisible = el.dataset.flip; state.showBack = true; return render(); }
  if ((el = at("data-grade"))) { gradeCard(el.dataset.deck, Number(el.dataset.grade)); render(); $(".memo")?.scrollIntoView({ block:"start" }); return; }
  if ((el = at("data-show"))) { state.shown[el.dataset.show] = true; actif(); return keep(); }
  if ((el = at("data-vu"))) { const v = store.get("vus", {}); v[el.dataset.vu] = true; store.set("vus", v); actif(); return keep(); }
  if ((el = t.closest("[data-jeu-go],[data-jeu-quit],[data-jeu-c],[data-jeu-f],[data-jeu-next],[data-jeu-pl],[data-jeu-pr]")) && !el.disabled) return jeuClick(el);
  if ((el = at("data-train"))) { state.trainSub = el.dataset.train; return render(); }
  if ((el = at("data-qcm")) && !el.disabled) {
    const id = el.dataset.qcm, s = store.get(`qcm:${id}`, null); if (!s) return;
    const k = el.dataset.qk; s.ans[k] = s.perm[k][+el.dataset.c]; store.set(`qcm:${id}`, s); actif();
    const q = state.qcmData[id]?.questions.find((x) => String(x.id) === String(k));
    if (q && s.ans[k] !== q.bonne_reponse) addErreur({ m: QCMS[id].m, chap: qcmNom(id), erreur: `${q.question} → j'ai répondu : ${q.choix[s.ans[k]]}`, correction: `${q.choix[q.bonne_reponse]} ${q.explication} ${QCM_MAT[QCMS[id].m].maj} : ${q.majeure_a_ecrire}`, src: `qcm:${id}:${k}` });
    return keep();
  }
  if ((el = at("data-qcmsel"))) { state.qcmId = el.dataset.qcmsel; return render(); }
  if ((el = at("data-qcmretry"))) {
    const id = el.dataset.qcmretry, s = store.get(`qcm:${id}`, null), d = state.qcmData[id];
    const rates = s.ids.filter((k) => s.ans[k] !== d.questions.find((q) => q.id === k).bonne_reponse);
    qcmNouvelle(id, rates); scrollTo(0, 0); return render();
  }
  if ((el = at("data-qcmnew"))) { const id = el.dataset.qcmnew; qcmNouvelle(id, state.qcmData[id].questions.map((q) => q.id)); scrollTo(0, 0); return render(); }

  if ((el = at("data-trou")) && !el.disabled) {
    const key = `trous:${state.ed.date}:${state.lang}`, r = store.get(key, {});
    r[el.dataset.trou] = +el.dataset.c; store.set(key, r); actif(); return keep();
  }
  if ((el = at("data-piege")) && !el.disabled) {
    const all = store.get("pieges", {}), d = (all[state.ed.date] ||= {});
    d[el.dataset.piege] = +el.dataset.c; store.set("pieges", all); actif(); return keep();
  }
  if ((el = at("data-retry")) && !el.disabled) { (state.retry ||= {})[el.dataset.retry] = +el.dataset.c; return keep(); }
  if ((el = at("data-btheme"))) { state.bankTheme = el.dataset.btheme; return render(); }
  if ((el = at("data-bibtype"))) { state.bibType = el.dataset.bibtype; return render(); }
  if ((el = at("data-garder"))) {
    const u = el.dataset.garder, G = store.get("gardees", {});
    if (G[u]) delete G[u];
    else { const a = ACTU.flatMap((k) => (state.ed?.rubriques?.[k] || []).map((x) => ({ ...x, rub: k }))).concat(Array.isArray(state.bank) ? state.bank : []).find((x) => x.lien === u);
      if (a) G[u] = { titre: a.titre, source: a.source, date: a.date, lien: a.lien, rub: a.rub || el.dataset.rub, resume: a.resume, copie: a.copie, notions: a.notions, auteur: a.auteur, accroche: a.accroche, gardee: today() }; }
    store.set("gardees", G); return render();
  }
  if ((el = at("data-read"))) { const u = el.dataset.read; state.read[u] = !state.read[u]; store.set("read", state.read); return render(); }

  if ((el = at("data-q")) && !el.disabled) {
    const ed = state.ed, i = +el.dataset.q, j = +el.dataset.c;
    (state.answers[qKey(ed)] ||= {})[i] = j; store.set("answers", state.answers);
    const q = ed.quiz[i];
    if (j === q.bonne) { state.stats.streak++; state.stats.best = Math.max(state.stats.best, state.stats.streak); }
    else { state.stats.streak = 0; if (ACTU.includes(q.matiere)) addErreur({ m: q.matiere, chap: q.tag === "Actu" ? "Quiz du jour · actu" : `Quiz du jour · ${q.tag}`, erreur: `${q.question} → j'ai répondu : ${q.choix[j]}`, correction: `${q.choix[q.bonne]}${q.explication && q.explication !== q.choix[q.bonne] ? `. ${q.explication}` : ""}`, src: `quiz:${qKey(ed)}:${i}` }); }
    store.set("stats", state.stats); actif();
    if (Object.keys(state.answers[qKey(ed)]).length === ed.quiz.length) recordResult();
    return keep();
  }

  if (t.id === "ev-add") {
    const date = $("#ev-date").value; if (!date) return alert("Choisis une date.");
    const ev = store.get("agenda", []);
    ev.push({ id: Date.now().toString(36), date, type: $("#ev-type").value, matiere: $("#ev-mat").value, titre: $("#ev-titre").value.trim() });
    store.set("agenda", ev); return keep();
  }
  if ((el = at("data-del"))) { store.set("agenda", store.get("agenda", []).filter((x) => x.id !== el.dataset.del)); return keep(); }

  if (t.id === "export") {
    const data = {};
    for (const k of ["answers", "stats", "history", "read", "leitner", "srs", "lacunes", "bilans", "newDay", "agenda", "actif", "vus", "pieges", "concours", "objectif", "gardees", "qcmHist", ...Object.keys(QCMS).map((k) => `qcm:${k}`), "erreurs", "todo", "kholleHist", "relu", "jeuRec", "coursMat", "coursRev", "droitVue", "lang", "colleur", "chapMat"]) data[k] = store.get(k, null);
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("ect:trous:")) data[k.slice(4)] = store.get(k.slice(4)); }
    const txt = JSON.stringify(data);
    navigator.clipboard?.writeText(txt).then(() => alert("Progression copiée. Colle-la dans une note pour la sauvegarder."), () => prompt("Copie ce texte :", txt));
  }
  if (t.id === "import") {
    const txt = prompt("Colle ici ta sauvegarde :"); if (!txt) return;
    try { const d = JSON.parse(txt); for (const k in d) if (d[k] != null && k !== "erreurs") store.set(k, d[k]); if (d.erreurs) store.set("erreurs", d.erreurs); location.reload(); }
    catch { alert("Sauvegarde invalide."); }
  }
});

// machine à exos : chaque étape est un petit formulaire
$("#view").addEventListener("submit", (e) => {
  const f = e.target.closest("[data-mx-step]"); if (!f) return;
  e.preventDefault(); mxSubmit(f); keep();
});
$("#view").addEventListener("change", (e) => {
  const t = e.target;
  if (t.closest("[data-mx-step]")) return mxDraft(t);
  if (t.dataset.note) {
    const ev = store.get("agenda", []), x = ev.find((y) => y.id === t.dataset.note);
    if (x) { const v = t.value === "" ? undefined : Math.max(0, Math.min(20, +t.value)); if (v === undefined) delete x.note; else x.note = v; store.set("agenda", ev); }
  }
  if (t.id === "concours" && t.value) store.set("concours", t.value);
  if (t.id === "objectif" && t.value) store.set("objectif", Math.max(8, Math.min(20, +t.value)));
});

$("#view").addEventListener("input", (e) => {
  if (e.target.closest("[data-mx-step]")) return mxDraft(e.target);
  const id = e.target.id;
  if (id !== "bankq" && id !== "coursq" && id !== "chapq") return;
  state[{ bankq: "bankQ", coursq: "coursQ", chapq: "chapQ" }[id]] = e.target.value; render();
  const i = $("#" + id); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
});
// fiches de cours : on retient les chapitres ouverts
$("#view").addEventListener("toggle", (e) => {
  const d = e.target; if (!d.dataset?.fch || state.coursQ) return;
  const o = store.get("coursOpen", {}); o[d.dataset.fch] = d.open; store.set("coursOpen", o);
}, true);

// ---------- démarrage ----------
const ancien = store.get("leitner", {});
store.set("srs", { ...depuisLeitner(ancien), ...store.get("srs", {}) });
synchroniserProfil(store.get("erreurs", []));
window.addEventListener("hashchange", lireLienBilan);
lireLienBilan();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
loadArchive();
loadIndicators();
loadCards();
loadPlan();
loadEdition();
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("#archive").value) loadEdition(); });
