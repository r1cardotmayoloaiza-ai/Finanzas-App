// Service worker mínimo para habilitar la instalación PWA sin almacenar datos financieros privados en caché.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* Use a generic notice. */ }
  const body = typeof data.body === "string" && data.body.length <= 160 ? data.body : "Tienes un recordatorio de pago en FINANZA.";
  const title = typeof data.title === "string" && data.title.trim() ? data.title.trim().slice(0, 80) : "FINANZA";
  const icon = new URL("/icon-192.png?v=2", self.location.origin).href;
  const badge = new URL("/notification-badge.svg?v=2", self.location.origin).href;
  event.waitUntil(self.registration.showNotification(title, { body, icon, badge, data: { path: "/private" } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) { await existing.focus(); return; }
    await self.clients.openWindow("/private");
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response("Sin conexión. Reintenta cuando tengas internet.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
      )
    );
  }
});

