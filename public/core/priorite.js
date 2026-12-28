// « Qu'est-ce que je dois travailler maintenant ? »
// Rend UNE action précise, chiffrée en minutes, justifiée en une phrase, avec un lien direct.
// Pur : ctx = { today, minutes, chapitres:[{m,ch,titre,maitrise}], echeances:[{date,m,type,ch?}],
//               lacunes:{}, srsDues: nombre, srsDuesParMat:{m:n}, journalLu: bool }

import { COEF, MATIERES, prochaineEtape } from "./profil.js";

const jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function candidats(ctx) {
  const { today } = ctx, out = [];
  const coefMax = Math.max(...Object.values(COEF));
  const echeance = (m, ch) => {
    const e = ctx.echeances.filter((x) => x.m === m && x.date >= today && (!x.ch || !ch || x.ch === ch)).sort((a, b) => a.date.localeCompare(b.date))[0];
    return e ? { e, j: jours(today, e.date) } : null;
  };
  const urgence = (ech) => (ech ? (ech.j <= 1 ? 3 : ech.j <= 3 ? 2 : ech.j <= 7 ? 1.4 : 1) : 1);

  // 1) Lacunes en cours de cycle : ce qui rapporte le plus, parce que ciblé.
  for (const l of Object.values(ctx.lacunes || {})) {
    const etape = prochaineEtape(l, today); if (!etape) continue;
    const ech = echeance(l.m, l.ch), w = (COEF[l.m] || 2) / coefMax;
    const base = { fiche: 70, exo: 80, verif: 60 }[etape];
    out.push({
      score: base * (0.6 + 0.4 * w) * urgence(ech) * (1 + 0.15 * Math.min(l.n - 1, 4)),
      type: etape, m: l.m, ch: l.ch, minutes: { fiche: 5, exo: 15, verif: 8 }[etape], lacune: l.id,
      action: { fiche: `Relis la partie du cours sur « ${l.notion} » puis valide la fiche créée`, exo: `Fais l'exercice ciblé sur « ${l.notion} »`, verif: `Vérifie que « ${l.notion} » est acquis : une question sans aide` }[etape],
      pourquoi: `${l.n > 1 ? `Raté ${l.n} fois` : "Raté"} (${l.sources.join(", ")})${ech ? `, ${ech.e.type} de ${MATIERES[l.m]} dans ${ech.j} j` : ""}.`,
    });
  }

  // 2) Cartes SRS en retard : coût faible, oubli garanti si on attend.
  if (ctx.srsDues > 0) out.push({
    score: Math.min(90, 35 + ctx.srsDues * 1.5), type: "srs", minutes: Math.min(20, Math.max(5, Math.round(ctx.srsDues * 0.4))),
    action: `Révise tes ${ctx.srsDues} cartes du jour`, pourquoi: "Elles arrivent à l'échéance d'oubli : les sauter aujourd'hui, c'est les réapprendre plus tard.",
  });

  // 3) Chapitres faibles pondérés par coefficient et échéance.
  for (const c of ctx.chapitres) {
    const ech = echeance(c.m, c.ch), w = (COEF[c.m] || 2) / coefMax;
    const faiblesse = c.maitrise == null ? 0.7 : 1 - c.maitrise;
    if (faiblesse < 0.25 && !ech) continue;
    out.push({
      score: 55 * faiblesse * (0.5 + 0.5 * w) * urgence(ech), type: "chapitre", m: c.m, ch: c.ch, minutes: 25,
      action: `${MATIERES[c.m]} ${c.ch} : questions du colleur puis refais les points ratés`,
      pourquoi: `${c.maitrise == null ? "Jamais travaillé dans l'appli" : `Maîtrise ${Math.round(c.maitrise * 100)} %`}, coef ${COEF[c.m]}${ech ? `, ${ech.e.type} dans ${ech.j} j` : ""}.`,
    });
  }

  // 4) Mise en condition : une khôlle dans 2 jours ou un DS dans 4 jours, et assez de temps → simulateur.
  //    Rien ne prépare mieux à une épreuve que l'épreuve elle-même (effet test).
  const ORAL = ["droit", "eco", "mgmt", "en", "es", "maths"];
  for (const e of ctx.echeances.filter((x) => x.date >= today)) {
    const j = jours(today, e.date), kh = /kh/i.test(e.type || ""), ds = /ds|concours|devoir/i.test(e.type || "");
    if (kh && j <= 2 && ORAL.includes(e.m)) out.push({ score: 75 * (j <= 1 ? 1.15 : 1), type: "kholle", m: e.m, minutes: 45,
      action: `Passe une khôlle blanche de ${MATIERES[e.m]} avec le khôlleur`, pourquoi: `Khôlle de ${MATIERES[e.m]} ${j === 0 ? "aujourd'hui" : j === 1 ? "demain" : "dans 2 j"} : entraîne-toi dans les vraies conditions, sujet, exposé et relances.` });
    if (ds && j >= 1 && j <= 4 && ["droit", "eco", "mgmt", "maths"].includes(e.m)) out.push({ score: 62 * (j <= 2 ? 1.2 : 1), type: "epreuve", m: e.m, minutes: 60,
      action: `Fais une épreuve blanche courte de ${MATIERES[e.m]} (1 h, chrono)`, pourquoi: `${e.type} de ${MATIERES[e.m]} dans ${j} j : compose en temps limité puis fais-toi corriger.` });
  }

  // 5) Journal du matin s'il n'est pas lu (avant midi seulement).
  if (ctx.journalLu === false && (ctx.heure ?? 8) < 12) out.push({ score: 30, type: "journal", minutes: 8, action: "Lis le journal du matin et garde une actu pour ta copie", pourquoi: "Les QCM d'actu de droit-éco t'ont coûté des points (4/10 et 6/10)." });

  return out.sort((a, b) => b.score - a.score);
}

// minutes = temps dispo. Garde la meilleure action qui tient dans ce temps.
export function quoiMaintenant(ctx) {
  const c = candidats(ctx), dispo = ctx.minutes ?? 25;
  return c.find((x) => x.minutes <= dispo) || c[0] || { type: "repos", minutes: 0, action: "Rien d'urgent : avance le prochain chapitre", pourquoi: "Aucune lacune ouverte, aucune carte due, aucune échéance proche." };
}
