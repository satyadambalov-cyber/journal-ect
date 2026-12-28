import { test } from "node:test";
import assert from "node:assert/strict";
import { grade, file, depuisLeitner } from "../public/core/srs.js";
import { signalerLacune, avancerLacune, prochaineEtape, encoderBilan, decoderBilan, importerBilan, maitriseChapitre } from "../public/core/profil.js";
import { quoiMaintenant } from "../public/core/priorite.js";

const T = "2026-12-25";

test("SRS : raté = revient aujourd'hui, réussites espacent", () => {
  let s = grade(null, 2, T); assert.equal(s.due, "2026-12-27");
  assert.equal(grade(null, 1, T).int, 1); assert.equal(grade(null, 3, T).int, 4);
  s = grade(s, 2, "2026-12-27"); assert.equal(s.int, 4);
  s = grade(s, 0, "2026-12-30"); assert.equal(s.due, "2026-12-30"); assert.equal(s.lapses, 1);
});

test("SRS : une carte ratée 3 fois ne part jamais à plus de 10 jours", () => {
  let s = { int: 60, ease: 2.8, reps: 5, lapses: 3 };
  s = grade(s, 3, T); assert.ok(s.int <= 10);
});

test("SRS : les cartes nées d'une erreur passent avant les nouvelles", () => {
  const cards = [{ id: "a" }, { id: "b", src: "err1" }];
  assert.equal(file(cards, {}, T)[0].id, "b");
});

test("Leitner repris sans perte", () => {
  assert.deepEqual(depuisLeitner({ x: { box: 3, due: T } }).x.int, 7);
});

test("Cycle complet d'une lacune, avec rechute", () => {
  let L = signalerLacune({}, { m: "eco", ch: "T1 C3", notion: "Effet d'éviction", source: "kholle" }, T);
  const id = Object.keys(L)[0];
  assert.equal(prochaineEtape(L[id], T), "fiche");
  L = avancerLacune(L, id, "fiche", T); assert.equal(prochaineEtape(L[id], T), "exo");
  L = avancerLacune(L, id, "exo_reussi", T); assert.equal(prochaineEtape(L[id], T), null);
  assert.equal(prochaineEtape(L[id], "2027-01-01"), "verif");
  L = avancerLacune(L, id, "verif_reussie", "2027-01-01"); assert.equal(L[id].etat, "verifiee");
  L = signalerLacune(L, { m: "eco", ch: "T1 C3", notion: "effet d'eviction", source: "ds" }, "2027-01-05");
  assert.equal(L[id].etat, "detectee"); assert.equal(L[id].n, 2); assert.deepEqual(L[id].sources, ["kholle", "ds"]);
});

test("Code bilan : aller-retour et rejet des codes invalides", () => {
  const b = { v: 1, outil: "kholle", m: "droit", ch: "T1 C3", date: T, note: 11, lacunes: [{ notion: "Charge de la preuve", detail: "art. 1353 oublié", correction: "Art. 1353 C. civ. : celui qui réclame l'exécution d'une obligation doit la prouver." }] };
  assert.deepEqual(decoderBilan("#bilan=" + encoderBilan(b)), b);
  assert.equal(decoderBilan("n'importe quoi"), null);
  const L = importerBilan({}, b, T); assert.equal(Object.keys(L).length, 1); assert.match(Object.values(L)[0].correction, /1353/);
});

test("Maîtrise : null sans signal, pénalité par lacune", () => {
  assert.equal(maitriseChapitre({}), null);
  assert.ok(maitriseChapitre({ colleur: [8, 10], lacunes: 2 }) < 0.8);
});

test("Maintenant : une lacune avec khôlle demain passe devant un chapitre faible", () => {
  const L = signalerLacune({}, { m: "droit", ch: "T1 C3", notion: "Charge de la preuve", source: "kholle" }, T);
  const r = quoiMaintenant({ today: T, minutes: 20, lacunes: L, srsDues: 0, journalLu: true,
    chapitres: [{ m: "maths", ch: "Ch. 7", maitrise: 0.3 }], echeances: [{ date: "2026-12-26", m: "droit", type: "Khôlle" }] });
  assert.equal(r.type, "fiche"); assert.match(r.pourquoi, /Khôlle de Droit dans 1 j/);
});

test("Maintenant : respecte le temps disponible", () => {
  const r = quoiMaintenant({ today: T, minutes: 10, lacunes: {}, srsDues: 12, journalLu: true, echeances: [], chapitres: [{ m: "mgmt", ch: "C6", maitrise: null }] });
  assert.ok(r.minutes <= 10);
});

test("Maintenant : khôlle demain + 45 min → khôlle blanche ; 25 min → autre chose de plus court", () => {
  const ctx = { today: T, lacunes: {}, srsDues: 0, journalLu: true, chapitres: [{ m: "mgmt", ch: "C6", maitrise: 0.4 }], echeances: [{ date: "2026-12-26", m: "droit", type: "Khôlle" }] };
  const r = quoiMaintenant({ ...ctx, minutes: 45 }); assert.equal(r.type, "kholle"); assert.match(r.pourquoi, /demain/);
  assert.notEqual(quoiMaintenant({ ...ctx, minutes: 25 }).type, "kholle");
});

test("Maintenant : DS dans 3 jours + 1 h → épreuve blanche", () => {
  const r = quoiMaintenant({ today: T, minutes: 60, lacunes: {}, srsDues: 0, journalLu: true, chapitres: [], echeances: [{ date: "2026-12-28", m: "maths", type: "DS" }] });
  assert.equal(r.type, "epreuve");
});
