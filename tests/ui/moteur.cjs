// Depuis la racine du dépôt, avec Playwright installé : node tests/ui/moteur.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const { chromium, devices } = require("playwright");
const racine = path.resolve("public");
const serveur = http.createServer((req, res) => {
  const fichier = path.resolve(racine, "." + new URL(req.url, "http://localhost").pathname);
  if (!fichier.startsWith(racine + path.sep) || !fs.statSync(fichier, { throwIfNoEntry:false })?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml" };
  res.setHeader("Content-Type", types[path.extname(fichier)] || "application/octet-stream");
  fs.createReadStream(fichier).pipe(res);
});
serveur.listen(0, "127.0.0.1", async () => {
  let navigateur;
  try {
    navigateur = await chromium.launch({ channel:process.env.PW_CHANNEL || undefined });
    const url = "http://127.0.0.1:" + serveur.address().port + "/index.html";
    const bilan = { v:1, outil:"kholle", m:"droit", ch:"T1 C3", date:"2026-12-25", note:11,
      lacunes:[{ notion:"Charge de la preuve", detail:"art. 1353 oublié" }] };
    const lien = url + "#bilan=" + encodeURIComponent(Buffer.from(JSON.stringify(bilan)).toString("base64"));
    for (const mobile of [true,false]) for (const sombre of [false,true]) {
      const erreurs = [];
      const p = await navigateur.newPage({ ...(mobile ? devices["iPhone 15"] : {}),
        viewport:mobile ? { width:393, height:852 } : { width:1440, height:900 },
        colorScheme:sombre ? "dark" : "light", locale:"fr-FR", serviceWorkers:"block" });
      p.setDefaultTimeout(6000);
      p.on("pageerror", e => erreurs.push(e.message));
      p.on("console", m => { if (m.type() === "error") erreurs.push(m.text()); });
      const lire = cle => p.evaluate(k => JSON.parse(localStorage.getItem("ect:" + k)), cle);
      await p.goto(lien, { waitUntil:"networkidle" });
      assert.equal(await p.evaluate(()=>location.hash), "");
      assert.match(await p.locator(".now").innerText(), /Charge de la preuve/);
      assert.equal(Object.values(await lire("lacunes"))[0].n, 1);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.CAPTURES) {
        fs.mkdirSync(process.env.CAPTURES, { recursive:true });
        await p.screenshot({ scale:"css", path:path.join(process.env.CAPTURES, (mobile ? "iphone" : "1440") + (sombre ? "-sombre" : "-clair") + ".png") });
      }
      await p.click(".go");
      await p.click("[data-rel-show]");
      assert.match(await p.locator("main").innerText(), /1353 oublié/);
      await p.goto(lien);
      await p.getByText(/déjà été importé/).waitFor();
      assert.equal((await lire("erreurs")).length, 1);
      await p.goto(url + "#bilan=invalide");
      await p.getByText(/Code bilan invalide/).waitFor();
      // Une réponse ratée reste due aujourd’hui, même après rechargement.
      await p.click(".go");
      await p.click("[data-flip]");
      assert.equal(await p.locator("[data-grade]").count(), 4);
      await p.click('[data-grade="0"]');
      const identifiant = "erreur:" + (await lire("erreurs"))[0].id;
      const jour = await p.evaluate(() => new Date().toLocaleDateString("sv-SE"));
      assert.equal((await lire("srs"))[identifiant].due, jour);
      await p.reload({ waitUntil:"networkidle" });
      await p.click(".go");
      await p.click("[data-rel-show]");
      await p.click('[data-rel="1"]');
      assert.equal((await lire("srs"))[identifiant], undefined);
      assert.deepEqual(await lire("lacunes"), {});
      await p.click('#tabs [data-tab="auj"]');
      const id = await p.evaluate(async () => {
        const { cartes } = await (await fetch("data/cartes.json")).json();
        const c = cartes[0];
        let h = 0;
        for (const ch of c.m + c.q) h = (h * 31 + ch.charCodeAt(0)) | 0;
        const id = "c" + (h >>> 0).toString(36);
        localStorage.setItem("ect:leitner", JSON.stringify({ [id]:{ box:2, due:"2020-01-01" } }));
        return id;
      });
      await p.reload({ waitUntil:"networkidle" });
      assert.equal((await lire("srs"))[id].int, 3);
      await p.click('[data-dispo="10"]');
      await p.click(".go");
      await p.click("[data-flip]");
      await p.click('[data-grade="1"]');
      await p.reload({ waitUntil:"networkidle" });
      assert.equal((await lire("srs"))[id].reps, 3);
      await p.click('#tabs [data-tab="moi"]');
      await p.click('[data-sub="moi:agenda"]');
      await p.fill("#ev-date", "2020-04-04");
      await p.click("#ev-add");
      p.once("dialog", d => d.accept("Point du DS"));
      await p.click("[data-lacune-agenda]");
      assert.match(await p.locator(".now").innerText(), /Point du DS/);
      await p.click('#tabs [data-tab="chap"]');
      if (await p.locator("[data-chback]").count()) await p.click("[data-chback]");
      await p.click('[data-chm="mgmt"]');
      await p.click('[data-chopen="mgmt.0"]');
      await p.waitForLoadState("networkidle");
      await p.locator(".ch-q summary").first().click();
      await p.locator('[data-colq][data-v="ko"]').first().click();
      assert.ok(Object.values(await lire("lacunes")).some(l => l.sources.includes("colleur")));

      await p.click("[data-chback]");
      await p.click('[data-sub="chap:erreurs"]');
      await p.locator("details:has(#er-err) summary").click();
      await p.selectOption("#er-m", "droit");
      await p.fill("#er-chap", bilan.ch);
      await p.fill("#er-err", bilan.lacunes[0].notion);
      await p.fill("#er-cor", bilan.lacunes[0].detail);
      await p.click("#er-save");
      const auto = "erreur:" + (await lire("erreurs"))[0].id;
      assert.equal((await lire("srs"))[auto].due, jour);
      await p.click("[data-revoir-dues]");
      // Les erreurs du DS et du colleur peuvent précéder la nouvelle carte.
      for (let i = 0; i < 2 && await p.locator(".memo h3").innerText() !== "Charge de la preuve"; i++) {
        await p.click("[data-flip]");
        await p.click('[data-grade="3"]');
      }
      assert.equal(await p.locator(".memo h3").innerText(), "Charge de la preuve");
      await p.click("[data-flip]");
      await p.evaluate(() => document.fonts.ready);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.CAPTURES) {
        await p.waitForTimeout(250);
        await p.screenshot({ scale:"css", path:path.join(process.env.CAPTURES, "revision-" + (mobile ? "iphone" : "1440") + (sombre ? "-sombre" : "-clair") + ".png") });
      }
      await p.click('[data-grade="2"]');
      const echeance = (await lire("srs"))[auto].due;
      assert.ok(echeance > jour);
      await p.reload({ waitUntil:"networkidle" });
      assert.equal((await lire("srs"))[auto].due, echeance);
      // Avancer le calendrier local sans modifier les échéances enregistrées.
      const semaine = await p.evaluate(() => {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        d.setHours(14, 0, 0, 0);
        return d.getTime();
      });
      await p.clock.setFixedTime(new Date(semaine));
      await p.reload({ waitUntil:"networkidle" });
      await p.click('#tabs [data-tab="chap"]');
      if (await p.locator("[data-chback]").count()) await p.click("[data-chback]");
      await p.click("[data-revoir-dues]");
      for (let i = 0; i < 5 && (await lire("srs"))[auto]; i++) {
        await p.click("[data-flip]");
        await p.click('[data-grade="2"]');
      }
      assert.equal((await lire("srs"))[auto], undefined);
      assert.equal((await lire("erreurs"))[0].ok, true);
      await p.click('#tabs [data-tab="chap"]');
      await p.click('[data-sub="chap:revision"]');
      await p.click('[data-fmat="maths"]');
      assert.match(await p.locator(".memo .discipline").innerText(), /formule/i);
      await p.click("[data-flip]");
      assert.equal(await p.locator(".notations button").count(), 4);
      assert.deepEqual(erreurs, []);
      console.log("OK", p.viewportSize(), sombre ? "sombre" : "clair");
      await p.close();
    }
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { await navigateur?.close(); serveur.close(); }
});
