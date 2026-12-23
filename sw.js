/* Emergency Card offline cache. The version comes from package.json at build time. */
var V = "ec-v0.21.0";
var FILES = ["./", "notes.html", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "qr-wechat.png", "qr-share.png", "borders.js"];
/* v0.20.0: one file per local language, all cached so the page changes language offline too. A missing one must not block installation. */
var LANGS = "zht ja ko th km ms vi id fil hi ar fr de it es".split(" ").map(function (k) { return "l-" + k + ".js"; });

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    /* Bypass the browser cache on install so the newest files are fetched */
    /* config.js is optional: a missing file must not block installation, or phones stay on the old version */
    return Promise.all(FILES.concat(LANGS).map(function (f) {
      var p = c.add(new Request(f, { cache: "reload" }));
      return f === "config.js" || LANGS.indexOf(f) >= 0 ? p.catch(function () {}) : p;
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Serve from cache first (opens instantly, works offline), refresh in the background for the next visit */
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(V).then(function (c) {
    return c.match(r, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(r, { cache: "no-cache" }).then(function (res) {
        if (res && res.ok) c.put(r, res.clone());
        return res;
      }).catch(function () { /* v0.19.0: only page loads fall back to the cached home page; scripts and images get a plain error */ return hit || (r.mode === "navigate" ? c.match("./") : Response.error()); });
      return hit || net;
    });
  }));
});
