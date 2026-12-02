// Service worker mínimo para habilitar la instalación PWA sin almacenar datos financieros privados en caché.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
