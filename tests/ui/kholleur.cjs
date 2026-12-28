// Khôlle complète avec un faux claude.use : choix → sujet → préparation → exposé → entretien → bilan.
// node tests/ui/kholleur.cjs  (CAPTURES=dossier pour garder les PNG)
const assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { chromium, devices } = require("playwright");
const page_ = "file://" + path.resolve(__dirname, "../../artifacts/kholleur/index.html");
const FAUX = () => {
  let n = 0; window.__prompts = [];
  const rep = (p) => {
    window.__prompts.push(p);
    if (p.includes("Tu prépares le sujet")) return { titre: "Le prêt oublié", support: "Le 3 mars 2026, Léa, fleuriste, prête 4 000 € à son voisin Marc sans écrit. Marc nie aujourd'hui avoir reçu la somme. Léa n'a qu'un relevé de virement.", consigne: "Conseillez Léa. Puis : qu'est-ce que la charge de la preuve ?", attendus: ["Qualifier l'acte juridique", "Art. 1353", "Art. 1359 : écrit au-delà de 1 500 €"], pieges: ["Confondre fait et acte"], axes: ["qualification", "preuve"] };
    if (p.includes("la khôlle de") && p.includes("est finie")) return { note: 11.5, grille: [{ critere: "Qualification", points: 3, sur: 5, justification: "Acte juridique vu, mais tard." }], verdict: "Bases là, articles flous.", forts: ["Plan clair"], progres: [{ quoi: "Art. 1359", comment: "Réciter les seuils de preuve écrite." }], lacunes: [{ notion: "Preuve des actes juridiques", ch: "T1 · C3", detail: "Seuil de 1 500 € oublié", correction: "Art. 1359 C. civ. : écrit exigé au-delà de 1 500 €." }], phrase_cle: "Le prêt est un acte juridique : sa preuve exige un écrit au-delà de 1 500 €." };
    n++; return { message: n < 3 ? `Question ${n} : quelle règle ?` : "C'est fini.", type: n < 3 ? "relance" : "fin", etat: { niveau: n, axes_testes: [], solides: [], fragiles: [] }, observations: [{ nature: "lacune", notion: "Preuve des actes juridiques", detail: "x", correction: "y" }] };
  };
  window.claude = { use: async (k) => k === "sample" ? { json: async (p) => rep(p) } : k === "tts" ? { speak: async () => {} } : null };
};
(async () => {
  const b = await chromium.launch(), out = process.env.CAPTURES;
  for (const [nom, ctxo] of [["iphone", { ...devices["iPhone 15"] }], ["bureau", { viewport: { width: 1440, height: 900 } }]]) {
    for (const scheme of ["light", "dark"]) {
      const ctx = await b.newContext({ ...ctxo, colorScheme: scheme }), p = await ctx.newPage(), errs = [];
      p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/fonts/.test(m.text()) && errs.push(m.text()));
      await p.addInitScript(FAUX);
      await p.goto(page_);
      const code = "KH1:" + Buffer.from(JSON.stringify({ m: "droit", ch: "T1 C3", lacunes: ["Charge de la preuve"] })).toString("base64");
      const shot = async (k) => out && nom === "iphone" && await p.screenshot({ path: `${out}/${k}-${scheme}.png`, fullPage: false });
      await p.waitForSelector("#tirer"); await p.fill("#codeapp", code); await p.waitForSelector("text=Khôlle ciblée par ton appli"); await shot("1-choix");
      assert.equal(await p.locator('#chs [aria-pressed="true"]').count(), 1);
      await p.click("#tirer"); await p.waitForSelector("#prep"); await shot("2-sujet");
      assert.match(await p.evaluate(() => window.__prompts[0]), /déjà ratés par l'élève : Charge de la preuve/);
      await p.click("#prep"); await p.fill("#brouillon", "I. Qualification II. Preuve"); await shot("3-prep");
      await p.click("#expo"); await p.fill("#rep", "Le prêt est un acte juridique, il faut un écrit."); await shot("4-expose");
      await p.click("#finexpo"); await p.waitForSelector(".msg.col"); 
      for (let i = 0; i < 2; i++) { await p.fill("#rep", "Article 1353."); await p.click("#envoyer"); await p.waitForTimeout(50); }
      await p.waitForSelector("#bilan"); await shot("5-entretien");
      assert.match(await p.evaluate(() => window.__prompts.at(-1)), /ÉLÈVE : Article 1353/);
      await p.click("#bilan"); await p.waitForSelector(".note"); await shot("6-bilan");
      const href = await p.getAttribute('a[href*="#bilan="]', "href"), cb = decodeURIComponent(href.split("#bilan=")[1]);
      const bilan = JSON.parse(Buffer.from(cb, "base64").toString("utf8"));
      assert.equal(bilan.v, 1); assert.equal(bilan.m, "droit"); assert.equal(bilan.ch, "T1 · C3"); assert.match(bilan.lacunes[0].correction, /1359/);
      await p.reload(); await p.waitForSelector(".note"); // la khôlle survit à un rechargement
      assert.deepEqual(errs, []); console.log("OK", nom, scheme); await ctx.close();
    }
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
