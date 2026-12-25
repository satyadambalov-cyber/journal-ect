// Construit artifacts/kholleur/index.html : la page claude.ai du khôlleur v2, avec le cours d'Adam embarqué
// (un artifact claude.ai ne peut pas lire GitHub Pages). À relancer à chaque nouveau chapitre :
//   node scripts/build-kholleur.mjs   puis republier l'artifact (Claude s'en charge).
import { readFileSync, writeFileSync } from "node:fs";

const lire = (p) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const net = (s) => String(s ?? "").replace(/<li>/g, " • ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const CAP = 3200; // caractères de cours par chapitre envoyés au khôlleur

const fiches = lire("public/data/fiches.json"), mun = lire("public/data/munitions.json");
const mats = {};
for (const m of ["droit", "eco", "mgmt", "maths"]) {
  mats[m] = fiches[m].chapters.map((ch) => {
    const lignes = [];
    for (const g of ch.maj || []) for (const it of g.items || []) lignes.push(`${it.k} : ${net(it.r)}`);
    for (const g of ch.groups || []) {
      for (const it of g.items || []) {
        if (it.pd) lignes.push(`Situation « ${it.k} » — problème : ${net(it.pd)} — règles : ${net(it.t)}`);
        else if (m === "maths") lignes.push(`${it.k} : ${net(it.f)} ${net(it.c)}`);
        else lignes.push(`${it.k}${it.a ? " (" + it.a + ")" : ""} : ${net(it.th || it.t)}${it.n ? " Ex. : " + net(it.n) : ""}`);
      }
    }
    let x = ""; for (const l of lignes) { if (x.length + l.length > CAP) break; x += (x ? "\n" : "") + l; }
    return { k: ch.k, t: ch.title, x };
  });
}
const art = {};
for (const lg of ["en", "es"]) art[lg] = (mun.langues?.[lg] || []).flatMap((th) => (th.ex || []).map((e) => ({ th: th.t, r: e.r, d: e.d, src: e.src, lien: e.lien })))
  .filter((e) => e.r && e.d && e.src).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 40);
const data = { maj: new Date().toISOString().slice(0, 10), mats, mun: { droit: mun.droit, eco: mun.eco, mgmt: mun.mgmt }, art };

const json = JSON.stringify(data).replace(/</g, "\\u003c");
for (const nom of ["kholleur", "epreuve"]) { // khôlleur v2 + épreuve blanche : même cours embarqué
  const src = readFileSync(new URL(`../artifacts/${nom}/src.html`, import.meta.url), "utf8");
  writeFileSync(new URL(`../artifacts/${nom}/index.html`, import.meta.url), src.replace("/*__DATA__*/null", json));
}
console.log("kholleur + epreuve : " + Math.round(json.length / 1024) + " Ko de cours embarqués");
