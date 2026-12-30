/* FRIENDS ARENA — service worker
   المستند (index.html) دايمًا من الشبكة الأول، فكل نشر بيوصل على طول.
   الصور والملفات الثابتة من الكاش، وبتتحدث في الخلفية. */
var VERSION = "arena-v1";
var DOC_KEY = "/arena/index.html";
var SHELL = ["./", "./index.html", "./img/header-friends-800.jpg", "./img/icon-192.png", "./img/icon-512.png"];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () {
    return self.clients.claim().catch(function () {});
  }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  var accept = req.headers.get("accept") || "";
  var isDoc = req.mode === "navigate" || accept.indexOf("text/html") !== -1;

  if (isDoc) {
    e.respondWith(fetch(req, { cache: "no-store" }).then(function (fresh) {
      if (fresh && fresh.ok) {
        caches.open(VERSION).then(function (c) { c.put(DOC_KEY, fresh.clone()).catch(function () {}); });
      }
      return fresh;
    }).catch(function () {
      return caches.open(VERSION).then(function (c) {
        return c.match(DOC_KEY).then(function (hit) { return hit || c.match("./"); });
      }).then(function (hit) {
        return hit || new Response("offline", { status: 503, headers: { "Content-Type": "text/plain" } });
      });
    }));
    return;
  }

  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()).catch(function () {}); }).catch(function () {});
        return hit;
      }
      return fetch(req).then(function (r) {
        if (r && r.ok) c.put(req, r.clone()).catch(function () {});
        return r;
      }).catch(function () {
        return new Response("", { status: 504 });
      });
    });
  }));
});
