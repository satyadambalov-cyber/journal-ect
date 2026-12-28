// Épreuve blanche complète avec un faux claude.use : choix → sujet → composition → correction.
const assert = require("node:assert/strict"), path = require("node:path");
const { chromium, devices } = require("playwright");
const page_ = "file://" + path.resolve(__dirname, "../../artifacts/epreuve/index.html");
const FAUX = () => {
  window.__prompts = [];
  const rep = (p) => {
    window.__prompts.push(p);
    if (p.includes("Rédige un sujet ORIGINAL")) return { titre: "DS blanc droit-éco", duree_min: 60, consignes: "Répondez de façon structurée.", parties: [
      { titre: "Économie", texte: "", questions: [{ num: "1", enonce: "Montrez que la rationalité parfaite peut être contestée.", points: 5 }, { num: "2", enonce: "Expliquez l'équilibre du consommateur.", points: 5 }] },
      { titre: "Droit", texte: "Thomas, plombier en Isère, installe une géolocalisation permanente.", questions: [{ num: "3", enonce: "Ce dispositif est-il licite ?", points: 10 }] }], corrige: [{ num: "1", attendus: ["Simon"], pieges: [] }] };
    return { note20: 9.5, verdict: "Éco correcte, syllogisme bancal.", questions: [{ num: "1", points: 3, sur: 5, commentaire: "Simon cité.", attendu: "Rationalité limitée (Simon)" }, { num: "3", points: 4, sur: 10, commentaire: "Majeure absente.", attendu: "Proportionnalité, art. L1121-1" }],
      methode: ["Pas de problème de droit formulé"], lacunes: [{ m: "droit", notion: "Proportionnalité de la surveillance", ch: "T1 · C1", detail: "Article oublié", correction: "Art. L1121-1 C. trav. : restrictions justifiées et proportionnées." }, { m: "eco", notion: "Rationalité limitée", ch: "T1 · C1", detail: "x", correction: "Simon (1955)." }],
      exos: [{ enonce: "Cas : vidéosurveillance en continu d'un entrepôt.", objectif: "Proportionnalité" }] };
  };
  window.claude = { use: async (k) => k === "sample" ? Object.assign(async () => ({ text: "" }), { json: async (p) => rep(p), limits: async () => ({ images: true }) }) : null };
};
(async () => {
  const b = await chromium.launch(), out = process.env.CAPTURES;
  for (const [nom, o] of [["iphone", { ...devices["iPhone 15"] }], ["bureau", { viewport: { width: 1440, height: 900 } }]]) for (const scheme of ["light", "dark"]) {
    const ctx = await b.newContext({ ...o, colorScheme: scheme }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    await p.addInitScript(FAUX); await p.goto(page_);
    const shot = async (k) => out && nom === "iphone" && await p.screenshot({ path: `${out}/${k}-${scheme}.png` });
    await p.waitForSelector("#tirer"); await shot("e1-choix"); await p.click("#tirer"); await p.waitForSelector("#go"); await shot("e2-sujet");
    assert.match(await p.evaluate(() => window.__prompts[0]), /Mme|DS de droit-économie/);
    await p.click("#go"); await p.fill('textarea[data-q="1"]', "Simon : rationalité limitée."); await p.waitForSelector("#photos"); await shot("e3-compo");
    await p.reload(); assert.equal(await p.inputValue('textarea[data-q="1"]'), "Simon : rationalité limitée."); // la copie survit
    await p.click("#rendre"); await p.waitForSelector(".note"); await shot("e4-corr");
    assert.match(await p.evaluate(() => window.__prompts.at(-1)), /RÉPONSE DE L'ÉLÈVE : Simon/);
    const liens = await p.$$eval('a[href*="#bilan="]', (a) => a.map((x) => x.href));
    assert.equal(liens.length, 2); // un code par matière (droit + éco)
    const b1 = JSON.parse(Buffer.from(decodeURIComponent(liens[0].split("#bilan=")[1]), "base64").toString());
    assert.equal(b1.outil, "copie"); assert.equal(b1.m, "eco");
    assert.deepEqual(errs, []); console.log("OK", nom, scheme); await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
