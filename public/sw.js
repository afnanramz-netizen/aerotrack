// Minimal service worker for AeroTrack: browser push notifications, plus the
// install criteria for "Add to Home Screen" (manifest.ts + a controlling
// service worker). Registered unconditionally by
// src/components/providers/ServiceWorkerRegistration.tsx.

self.addEventListener('fetch', (event) => {
  // No offline cache yet: pass every request straight through to the network.
  event.respondWith(fetch(event.request));
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'AeroTrack', {
      body: data.body || '',
      data: { relatedIdentifier: data.relatedIdentifier || null },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Deep-link param confirmed against src/components/saved/SavedView.tsx
  // and src/components/flight/FavoriteButton.tsx, which both open a flight
  // by id with `/?flight=<icao24>`.
  const target = event.notification.data?.relatedIdentifier
    ? `/?flight=${event.notification.data.relatedIdentifier}`
    : '/';
  event.waitUntil(self.clients.openWindow(target));
});
