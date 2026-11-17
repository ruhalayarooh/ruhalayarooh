/* Rooh — Service Worker (network-first so new deploys reach devices instantly,
   with an offline cache fallback + push notification display). */
const CACHE = "rooh-v12";
const CORE = [
  "index.html", "manifest.json", "config.js",
  "css/base.css", "css/motion.css", "css/modules.css",
  "js/supabase-lite.js",
  "js/lottie-anims.js", "js/motion.js", "js/data.js", "js/rbac.js", "js/security.js", "js/ui.js",
  "js/files.js", "js/mail.js", "js/backend.js",
  "js/game.js", "js/directory.js", "js/conference.js", "js/timetable.js",
  "js/duty.js", "js/modules.js", "js/admin.js", "js/migrate.js",
  "js/public.js", "js/app.js", "js/pwa.js",
  "assets/logo.png", "assets/favicon.png", "assets/icon-192.png", "assets/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* server work is never cached: functions must always be live, or the
     app could show yesterday's answer */
  if (url.pathname.indexOf("/.netlify/") === 0) return;
  e.respondWith(
    fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then(c => c || caches.match("index.html")))
  );
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  const n = d.notification || d;
  e.waitUntil(self.registration.showNotification(n.title || "Rooh", {
    body: n.body || n.message || "", icon: "assets/icon-192.png", badge: "assets/icon-192.png",
    data: { url: (n.data && n.data.url) || "index.html" }, vibrate: [80, 40, 80]
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "index.html";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) { if ("focus" in c) return c.focus(); }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  }));
});

self.addEventListener("message", e => {
  const m = e.data || {};
  if (m.type === "notify" && self.registration.showNotification) {
    self.registration.showNotification(m.title || "Rooh", {
      body: m.body || "", icon: "assets/icon-192.png", badge: "assets/icon-192.png", vibrate: [80, 40, 80]
    });
  }
  if (m.type === "skipWaiting") self.skipWaiting();
});
