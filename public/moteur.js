import { decoderBilan, importerBilan, signalerLacune, cleNotion, MATIERES } from "./core/profil.js";

// Le carnet reste la source des erreurs ouvertes, y compris après suppression ou correction.
export function profilDuCarnet(erreurs, jour) {
  let profil = {};
  for (const e of [...erreurs].reverse()) {
    if (e.ok || !e.erreur) continue;
    const source = e.source || (e.src?.startsWith("oral:") ? "colleur" : e.src?.startsWith("kh:") ? "kholle" : "carnet");
    const ch = (e.chap || "").split(" · ")[0];
    const id = cleNotion(e.m, ch, e.erreur);
    profil = signalerLacune(profil, { m:e.m, ch, notion:e.erreur, detail:e.correction, source }, e.date || jour);
    profil[id].n += Math.max(0, (e.n || 1) - 1);
    profil[id].erreurId = e.id;
    if (e.pourquoi) profil[id].pourquoi = e.pourquoi;
  }
  return profil;
}

export function lireBilan(texte) {
  let b;
  try {
    const code = texte.trim().split("#bilan=").pop();
    if (code.length > 65536) return null;
    b = decoderBilan(decodeURIComponent(code));
  } catch { return null; }
  if (!b || typeof b.m !== "string" || !Object.hasOwn(MATIERES, b.m) ||
      !["kholle", "copie"].includes(b.outil) || (b.ch != null && typeof b.ch !== "string") ||
      (b.note != null && (!Number.isFinite(b.note) || b.note < 0 || b.note > 20)) ||
      (b.date != null && (typeof b.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.date))) ||
      b.lacunes.some(x => typeof x?.notion !== "string" || !x.notion.trim() ||
        (x.detail != null && typeof x.detail !== "string") || (x.correction != null && typeof x.correction !== "string"))) return null;
  return { v:1, outil:b.outil, m:b.m, ch:(b.ch || "").trim().slice(0,120), date:b.date || "", note:b.note,
    lacunes:b.lacunes.slice(0,12).map(x => ({ notion:x.notion.trim().slice(0,120), detail:(x.detail || "").trim().slice(0,300), ...(x.correction ? { correction:x.correction.trim().slice(0,400) } : {}) })) };
}

export function integrerBilan(erreurs, bilan, jour, creerId) {
  const liste = erreurs.map(e => ({ ...e }));
  for (const l of Object.values(importerBilan({}, bilan, jour))) {
    const ancien = liste.find(e => e.source === bilan.outil && cleNotion(e.m, e.chap, e.erreur) === l.id);
    const entree = { m:l.m, chap:l.ch, erreur:l.notion, correction:l.correction || ancien?.correction || (l.detail ? "Ce qui manquait : " + l.detail : "Reprends cette notion dans ton cours."),
      pourquoi:l.detail || ancien?.pourquoi || "",
      source:bilan.outil, date:jour, n:(ancien?.n || 0) + l.n, ok:false };
    if (ancien) Object.assign(ancien, entree);
    else liste.unshift({ id:creerId(), ...entree });
  }
  return liste;
}
