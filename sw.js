/* TSPDC service worker: shows push notifications even when the portal is closed.
   Host this file in the SAME folder as index.html (same address, HTTPS). It does not cache anything. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { t: "TSPDC", b: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(String(d.t || "TSPDC").slice(0, 80), {
    body: String(d.b || "").slice(0, 200),
    tag: d.g || "tspdc",
    renotify: true,
    data: { u: d.u || "./" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.u) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (list) => {
    for (const c of list) {
      if (new URL(c.url).origin === new URL(self.registration.scope).origin) {
        if ("navigate" in c && c.url !== u) await c.navigate(u);
        if ("focus" in c) return c.focus();
      }
    }
    return self.clients.openWindow(u);
  }));
});

/* the browser replaced the subscription: tell any open portal tab; otherwise the portal re-subscribes the next time it opens */
self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil(self.clients.matchAll({ includeUncontrolled: true }).then((l) => l.forEach((c) => c.postMessage({ type: "pushchange" }))));
});
