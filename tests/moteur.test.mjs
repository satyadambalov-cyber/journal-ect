import test from "node:test";
import assert from "node:assert/strict";
import { encoderBilan } from "../public/core/profil.js";
import { lireBilan, integrerBilan, profilDuCarnet } from "../public/moteur.js";

const jour = "2026-12-25";
const exemple = { v:1, outil:"copie", m:"eco", ch:"C2", date:jour, note:0,
  lacunes:[{ notion:"Définition", detail:"À reprendre" }] };

test("Bilan brut, lien encodé et formats incorrects", () => {
  const code = encoderBilan(exemple);
  assert.deepEqual(lireBilan(code), exemple);
  assert.deepEqual(lireBilan("https://exemple.fr/#bilan=" + encodeURIComponent(code)), exemple);
  for (const patch of [{ outil:"autre" }, { m:"constructor" }, { note:22 }, { lacunes:[null] }, { lacunes:[{ notion:" " }] }])
    assert.equal(lireBilan(encoderBilan({ ...exemple, ...patch })), null);
  assert.equal(lireBilan("#bilan=%"), null);
});

test("Une rechute réactive la même entrée sans écraser les autres erreurs", () => {
  const liste = integrerBilan([], exemple, jour, () => "1");
  liste[0].ok = true;
  assert.deepEqual(profilDuCarnet(liste, jour), {});
  const suite = integrerBilan(liste, exemple, jour, () => "2");
  assert.equal(suite.length, 1);
  assert.equal(suite[0].n, 2);
  assert.equal(suite[0].ok, false);
  assert.equal(liste[0].ok, true);
});

test("Le carnet et le colleur regroupent une même notion sans perdre la cible", () => {
  const e = { m:"eco", chap:"C2", erreur:"Définition" };
  const profil = profilDuCarnet([{ ...e, id:"a", src:"oral:q", n:2 }, { ...e, id:"b" }], jour);
  const [l] = Object.values(profil);
  assert.deepEqual(l.sources, ["carnet", "colleur"]);
  assert.equal(l.n, 3);
  assert.equal(l.erreurId, "a");
});
