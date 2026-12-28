// Répétition espacée ECT (inspirée de SM-2, simplifiée pour un usage quotidien sur téléphone).
// Pur : aucune dépendance au DOM ni au stockage. Une carte = { id, m, ch, type, q, r, src? }.
// Un état = { due:"AAAA-MM-JJ", int: jours, ease: 1.3..2.8, reps, lapses }.
// Note : 0 = raté, 1 = difficile, 2 = bien, 3 = facile.

export const TYPES = ["definition", "auteur", "traduction", "formule", "juridique", "mecanisme", "ouverte"];

const DAY = 864e5;
export const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * DAY).toISOString().slice(0, 10);

export function grade(state, note, today) {
  const s = state ? { ...state } : { int: 0, ease: 2.3, reps: 0, lapses: 0 };
  if (note === 0) {
    s.lapses += 1; s.reps = 0; s.int = 0;
    s.ease = Math.max(1.3, s.ease - 0.2);
    s.due = today; // revient dans la même séance
    return s;
  }
  s.ease = Math.min(2.8, Math.max(1.3, s.ease + [0, -0.15, 0, 0.15][note]));
  s.reps += 1;
  if (s.reps === 1) s.int = [0, 1, 2, 4][note]; // difficile / bien / facile ne doivent pas tomber le même jour
  else if (s.reps === 2) s.int = note === 1 ? 2 : note === 3 ? 7 : 4;
  else s.int = Math.round(s.int * (note === 1 ? 1.2 : note === 3 ? s.ease * 1.3 : s.ease));
  // Une carte souvent ratée (lacune avérée) ne s'éloigne jamais de plus de 10 jours.
  if (s.lapses >= 3) s.int = Math.min(s.int, 10);
  s.int = Math.max(1, Math.min(s.int, 120));
  s.due = addDays(today, s.int);
  return s;
}

// File du jour : cartes dues (les plus en retard et les plus ratées d'abord), puis nouvelles.
export function file(cards, etats, today, { nouvelles = 10 } = {}) {
  const dues = cards.filter((c) => etats[c.id] && etats[c.id].due <= today)
    .sort((a, b) => (etats[a.id].due.localeCompare(etats[b.id].due)) || (etats[b.id].lapses - etats[a.id].lapses));
  // Les cartes nées d'une erreur passent avant les nouvelles cartes de cours.
  const neuves = cards.filter((c) => !etats[c.id]).sort((a, b) => (b.src ? 1 : 0) - (a.src ? 1 : 0));
  return [...dues, ...neuves.slice(0, nouvelles)];
}

// Maîtrise d'un ensemble de cartes, entre 0 et 1 (null si jamais travaillé).
export function maitrise(cards, etats) {
  const vues = cards.filter((c) => etats[c.id]);
  if (!vues.length) return null;
  const sc = vues.map((c) => { const e = etats[c.id]; return Math.min(1, e.int / 21) * (e.lapses >= 3 ? 0.7 : 1); });
  return sc.reduce((a, b) => a + b, 0) / cards.length;
}

// Reprise de l'ancien Leitner (store "leitner" : { id: { box, due } }) sans rien perdre.
const BOXES = [0, 1, 3, 7, 15, 30];
export function depuisLeitner(leitner) {
  const out = {};
  for (const [id, v] of Object.entries(leitner || {})) out[id] = { due: v.due, int: BOXES[v.box] || 1, ease: 2.3, reps: v.box, lapses: 0 };
  return out;
}
