/* Emergency Card offline cache. The version comes from package.json at build time. */
var V = "ec-v0.25.1";
var FILES = ["./", "notes.html", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "sign.woff2", "qr-wechat.png", "qr-share.png", "borders.js"];
/* v0.20.0: one file per local language, all cached so the page changes language offline too. A missing one must not block installation. */
var LANGS = "zht ja ko th km ms vi id fil hi ar fr de it es".split(" ").map(function (k) { return "l-" + k + ".js"; });
/* v0.23.0: the notes page has its own language files */
var NOTES = LANGS.map(function (f) { return f.replace("l-", "n-"); });

/* v0.21.1: Cloudflare redirects notes.html to /notes. Browsers refuse to open a page from a stored response that was redirected, so store a clean copy. */
function plain(res) {
  if (!res.redirected) return Promise.resolve(res);
  return res.blob().then(function (b) { return new Response(b, { status: 200, headers: res.headers }); });
}

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    /* Bypass the browser cache on install so the newest files are fetched */
    /* config.js is optional: a missing file must not block installation, or phones stay on the old version */
    return Promise.all(FILES.concat(LANGS, NOTES).map(function (f) {
      var p = fetch(new Request(f, { cache: "reload" })).then(function (res) {
        if (!res.ok) throw new Error(f);
        return plain(res);
      }).then(function (res) { return c.put(f, res); });
      return f === "config.js" || /^[ln]-/.test(f) ? p.catch(function () {}) : p;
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
        if (res && res.ok) plain(res.clone()).then(function (x) { return c.put(r, x); }).catch(function () {});
        return res;
      }).catch(function () { /* v0.19.0: only page loads fall back to the cached home page; scripts and images get a plain error */ return hit || (r.mode === "navigate" ? c.match("./") : Response.error()); });
      return hit || net;
    });
  }));
});
