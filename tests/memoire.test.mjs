import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { actualiserCarnet, cartesDuCarnet, noterLacune, typeCarte } from "../public/memoire.js";
import { file, grade, TYPES } from "../public/core/srs.js";
import { prochaineEtape } from "../public/core/profil.js";

const jour = "2026-12-25";
const e = { id:"x", m:"eco", erreur:"Question", correction:"Réponse", n:1 };
const initial = () => actualiserCarnet([e], {}, {}, jour);

test("Les sept formats sont représentés et un type explicite prime", () => {
  const { cartes } = JSON.parse(readFileSync(new URL("../public/data/cartes.json", import.meta.url)));
  assert.deepEqual(new Set(cartes.map(typeCarte)), new Set(TYPES));
  assert.equal(typeCarte({ ...cartes[0], type:"ouverte" }), "ouverte");
});

test("Création immédiate, révision, conservation et suppression de la carte", () => {
  const { profil, srs } = initial();
  const cartes = cartesDuCarnet(profil);
  assert.equal(file(cartes, srs, jour, { nouvelles:0 })[0].r, e.correction);
  const id = cartes[0].id;
  srs[id] = grade(srs[id], 2, jour);
  const suite = actualiserCarnet([e], profil, srs, jour);
  assert.equal(suite.srs[id].due, "2026-12-26");
  assert.equal(actualiserCarnet([{ ...e, n:2 }], profil, srs, jour).srs[id].due, jour);
  assert.equal(actualiserCarnet([{ ...e, correction:"Autre" }], profil, srs, jour).srs[id].due, jour);
  assert.deepEqual(actualiserCarnet([], profil, srs, jour).srs, {});
  assert.deepEqual(actualiserCarnet([{ ...e, ok:true }], profil, srs, jour).srs, {});
});

test("Les rappels intermédiaires ne décalent pas la vérification à J+7", () => {
  const { profil, srs } = initial(), id = Object.keys(profil)[0];
  const p = noterLacune(profil, id, 2, jour);
  const suite = actualiserCarnet([e], p, srs, "2026-12-26");
  const rappel = noterLacune(suite.profil, id, 3, "2026-12-26");
  assert.equal(prochaineEtape(rappel[id], "2026-12-31"), null);
  assert.equal(prochaineEtape(rappel[id], "2027-01-01"), "verif");
  assert.equal(noterLacune(rappel, id, 2, "2027-01-01")[id].etat, "verifiee");
  const rate = noterLacune(rappel, id, 0, "2027-01-01");
  assert.equal(rate[id].etat, "detectee");
  assert.equal(actualiserCarnet([e], rate, srs, jour).profil[id].n, 2);
});
