// Network-only preview worker. No cached pages, data or authenticated requests.
// Keep US and BR PWA caches completely separate.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
// Deliberately no fetch handler or offline mutation queue.
