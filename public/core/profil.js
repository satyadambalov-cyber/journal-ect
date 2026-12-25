// Profil d'apprentissage : le « cerveau » commun de l'appli. Toutes les briques (khôlle, SRS,
// journal, DS, carnet d'erreurs) écrivent ici et lisent ici. Pur : on lui passe les données,
// il rend des objets ; la persistance reste dans app.js (store "ect:*").
//
// Cycle d'une lacune (point 10 du cahier des charges) :
//   detectee -> fiche (carte SRS créée) -> exercee (exo ciblé fait) -> verifiee (réussie à J+7 au moins)
//   Une rechute (nouvelle erreur sur la même notion) remet la lacune à "detectee" et incrémente n.

import { addDays } from "./srs.js";

export const MATIERES = { maths: "Maths", mgmt: "Management", eco: "Économie", droit: "Droit", en: "Anglais", es: "Espagnol", cg: "Culture générale" };

// Coefficients moyens top 10 écoles ECT (2026, sur 30). Éco-droit est une seule épreuve : moitié chacun.
export const COEF = { mgmt: 6.7, eco: 2.85, droit: 2.85, maths: 5.6, cg: 4.1, en: 3.5, es: 2 };

export const cleNotion = (m, ch, notion) => [m, ch || "", (notion || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim()].join("|");

// source : "kholle" | "ds" | "srs" | "colleur" | "exo" | "journal"
export function signalerLacune(lacunes, { m, ch, notion, source, detail = "", correction = "" }, today) {
  const id = cleNotion(m, ch, notion), L = { ...lacunes }, old = L[id];
  L[id] = old
    ? { ...old, etat: "detectee", n: old.n + 1, vu: today, detail: detail || old.detail, correction: correction || old.correction || "", sources: [...new Set([...old.sources, source])] }
    : { id, m, ch, notion, etat: "detectee", n: 1, depuis: today, vu: today, detail, correction, sources: [source] };
  return L;
}

export function avancerLacune(lacunes, id, evenement, today) {
  const l = lacunes[id]; if (!l) return lacunes;
  const L = { ...lacunes }, x = { ...l, vu: today };
  if (evenement === "fiche" && x.etat === "detectee") x.etat = "fiche";
  if (evenement === "exo_reussi") { x.etat = "exercee"; x.reussi = today; }
  if (evenement === "exo_rate") { x.etat = "detectee"; x.n += 1; }
  // Vérification : une réussite au moins 7 jours après la dernière réussite d'exo.
  if (evenement === "verif_reussie" && x.reussi && addDays(x.reussi, 7) <= today) x.etat = "verifiee";
  L[id] = x; return L;
}

// Ce que la lacune réclame maintenant : l'étape suivante du cycle.
export function prochaineEtape(l, today) {
  if (l.etat === "detectee") return "fiche";
  if (l.etat === "fiche") return "exo";
  if (l.etat === "exercee") return l.reussi && addDays(l.reussi, 7) <= today ? "verif" : null;
  return null;
}

// Maîtrise d'un chapitre, 0..1, combinant les signaux disponibles (null = jamais travaillé).
// sig = { colleur: [ok, total], srs: 0..1|null, notes: [/20...], lacunes: nombre ouvertes }
export function maitriseChapitre(sig) {
  const parts = [];
  if (sig.colleur && sig.colleur[1]) parts.push(sig.colleur[0] / sig.colleur[1]);
  if (sig.srs != null) parts.push(sig.srs);
  if (sig.notes && sig.notes.length) parts.push(Math.min(1, sig.notes.reduce((a, b) => a + b, 0) / sig.notes.length / 16));
  if (!parts.length) return null;
  const base = parts.reduce((a, b) => a + b, 0) / parts.length;
  return Math.max(0, base - 0.08 * (sig.lacunes || 0));
}

// Code d'échange avec les outils IA hébergés sur claude.ai (khôlle, correction de copie).
// Ils tournent sur l'abonnement mais ne partagent pas le stockage de l'appli : ils rendent un
// « code bilan » que l'appli importe (lien #bilan=... ou copier-coller).
// Format v1 : { v:1, outil:"kholle"|"copie", m, ch, date, note?, lacunes:[{notion, detail, correction?}] }
//   detail = ce que l'élève a dit ou oublié ; correction = la bonne réponse à retenir (dos de la carte SRS).
export const encoderBilan = (b) => btoa(unescape(encodeURIComponent(JSON.stringify(b))));
export function decoderBilan(code) {
  try {
    const b = JSON.parse(decodeURIComponent(escape(atob(String(code).trim().replace(/^#?bilan=/, "")))));
    if (b.v !== 1 || !MATIERES[b.m] || !Array.isArray(b.lacunes)) return null;
    return b;
  } catch { return null; }
}
export function importerBilan(lacunes, b, today) {
  let L = lacunes;
  for (const x of b.lacunes.slice(0, 12)) if (x && x.notion) L = signalerLacune(L, { m: b.m, ch: b.ch, notion: String(x.notion).slice(0, 120), source: b.outil, detail: String(x.detail || "").slice(0, 300), correction: String(x.correction || "").slice(0, 400) }, today);
  return L;
}
