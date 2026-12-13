/* Emergency Card offline cache. Change the version number below on every release. */
var V = "ec-v0.16.0";
var FILES = ["./", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "qr-wechat.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    /* Bypass the browser cache on install so the newest files are fetched */
    /* config.js is optional: a missing file must not block installation, or phones stay on the old version */
    return Promise.all(FILES.map(function (f) {
      var p = c.add(new Request(f, { cache: "reload" }));
      return f === "config.js" ? p.catch(function () {}) : p;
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
      }).catch(function () { return hit || c.match("./"); });
      return hit || net;
    });
  }));
});
