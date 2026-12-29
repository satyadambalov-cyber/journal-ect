// Service worker : l'app s'ouvre même hors connexion (dernière édition en cache).
const CACHE = "ect-v44";
const SHELL = ["./", "index.html", "styles.css", "app.js", "moteur.js", "memoire.js", "data/cartes.json", "core/priorite.js", "core/profil.js", "core/srs.js", "data/fiches.json", "machine.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon.svg", "piege.html", "piege.js", "data/oral.json", "data/chapitres.json", "data/munitions.json", "data/articles-droit.json", "vendor/fonts/inter.woff2", "vendor/fonts/caslon-400.woff2", "vendor/fonts/caslon-700.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (contenu frais), cache en secours.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
