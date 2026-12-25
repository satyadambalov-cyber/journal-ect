import { TYPES } from "./core/srs.js";
import { avancerLacune, prochaineEtape } from "./core/profil.js";
import { profilDuCarnet } from "./moteur.js";

export const formats = {
  definition: ["Définition", "Définis le terme avec tes propres mots."],
  auteur: ["Auteur", "Relie l’auteur à son idée principale."],
  traduction: ["Traduction", "Traduis à voix haute avant de vérifier."],
  formule: ["Formule", "Écris le résultat et ses conditions d’application."],
  juridique: ["Droit", "Énonce la règle et ses conditions."],
  mecanisme: ["Mécanisme", "Explique chaque étape du raisonnement."],
  ouverte: ["Question ouverte", "Formule une réponse complète sans consulter le cours."]
};

export function typeCarte({ type, m, q }) {
  if (TYPES.includes(type)) return type;
  if (m === "en" || m === "es") return "traduction";
  if (m === "maths") return "formule";
  if (m === "droit") return "juridique";
  if (/selon |auteur|théorie de |apports? de |qui (a |est |propose)|mintzberg|porter|keynes|schumpeter/i.test(q)) return "auteur";
  if (/défin|qu.est.ce qu|signifie|^c.est quoi/i.test(q)) return "definition";
  if (/pourquoi|comment|étapes|mécanisme|conséquences|effets|causes/i.test(q)) return "mecanisme";
  return "ouverte";
}

export const idCarte = l => "erreur:" + l.erreurId;

export function cartesDuCarnet(profil) {
  return Object.values(profil).filter(l => l.etat !== "verifiee").map(l => ({
    id:idCarte(l), m:l.m, ch:l.ch || "Carnet d’erreurs", q:l.notion, r:l.detail, ...(l.pourquoi ? { w:l.pourquoi } : {}),
    src:l.id, type:"ouverte"
  }));
}

// Le compteur du carnet reste distinct des tentatives de révision.
export function actualiserCarnet(erreurs, avant, progression, jour) {
  const profil = profilDuCarnet(erreurs, jour), srs = { ...progression };
  const actifs = new Set();
  for (const l of Object.values(profil)) {
    const id = idCarte(l), ancien = avant[l.id];
    actifs.add(id);
    l.occurrences = l.n;
    if (ancien && ancien.erreurId === l.erreurId && (ancien.occurrences ?? ancien.n) === l.n && ancien.detail === l.detail) {
      l.etat = ancien.etat;
      l.n = ancien.n;
      l.vu = ancien.vu;
      if (ancien.reussi) l.reussi = ancien.reussi;
    } else {
      srs[id] = { due:jour, int:0, ease:srs[id]?.ease ?? 2.3, reps:0, lapses:srs[id]?.lapses ?? 0 };
    }
    if (!srs[id]) srs[id] = { due:jour, int:0, ease:2.3, reps:0, lapses:0 };
    if (l.etat === "verifiee") delete srs[id];
  }
  for (const id of Object.keys(srs)) if (id.startsWith("erreur:") && !actifs.has(id)) delete srs[id];
  return { profil, srs };
}

export function noterLacune(profil, id, note, jour) {
  if (!profil[id]) return profil;
  const etape = prochaineEtape(profil[id], jour);
  if (note === 0) return avancerLacune(profil, id, "exo_rate", jour);
  if (etape === "verif") return avancerLacune(profil, id, "verif_reussie", jour);
  if (etape === "fiche") profil = avancerLacune(profil, id, "fiche", jour);
  return etape ? avancerLacune(profil, id, "exo_reussi", jour) : profil;
}
