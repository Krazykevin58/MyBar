var CACHE = "duffliders-bar-2";
var FILES = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/app.js",
  "./js/machine.js",
  "./js/recipes.js",
  "./manifest.webmanifest",
  "./assets/hoedown-bg.jpg",
  "./assets/alfa-slab-latin.woff2",
  "./assets/rye-latin.woff2",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(FILES);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key !== CACHE; }).map(function (key) {
      return caches.delete(key);
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(function (hit) {
    var network = fetch(event.request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return response;
    }).catch(function () { return hit || caches.match("./index.html"); });
    return hit || network;
  }));
});
