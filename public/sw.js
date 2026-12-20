const SIGNAL_CACHE = "stellarswipe-signals-v1";
const SIGNAL_API_PATTERN = /\/api\/signals/;

// ── PWA app shell / static asset caching (#1218) ────────────────────────────
const STATIC_CACHE = "stellarswipe-static-v1";
const APP_SHELL_URLS = ["/", "/manifest.json", "/favicon.ico", "/badge-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== SIGNAL_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  return (
    request.destination === "style" ||
    request.destination === "script" ||
    request.destination === "image" ||
    request.destination === "font" ||
    request.destination === "document"
  );
}

// ── Fetch: network-first for signal API ──────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Cache-first (with background refresh) for the app shell and static
  // assets so the app keeps working offline once installed.
  if (isStaticAsset(request)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);
        return cached ?? networkFetch;
      })
    );
    return;
  }

  if (SIGNAL_API_PATTERN.test(request.url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(SIGNAL_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(
            (cached) =>
              cached ??
              new Response(
                JSON.stringify({
                  offline: true,
                  items: [],
                  page: 1,
                  pageSize: 0,
                  nextPage: null,
                  hasMore: false,
                }),
                {
                  status: 200,
                  headers: {
                    "Content-Type": "application/json",
                    "X-Offline-Cache": "true",
                  },
                }
              )
          )
        )
    );
  }
});

// ── Push notifications ────────────────────────────────────────────────────────
self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? {};
  const title = data.title ?? "StellarSwipe Alert";
  const options = {
    body: data.body ?? "",
    icon: "/favicon.ico",
    badge: "/badge-icon.png",
    data: { url: data.url ?? "/" },
    tag: data.tag ?? "stellarswipe",
    renotify: true,
  };

  const showPromise = caches
    .open("notification-preferences")
    .then((cache) => cache.match("/preferences"))
    .then((response) => (response ? response.json() : null))
    .then((prefs) => {
      if (prefs) {
        if (prefs.alertsEnabled === false) {
          return;
        }
        if (data.category && prefs[data.category] === false) {
          return;
        }
      }
      return self.registration.showNotification(title, options);
    })
    .catch(() => {
      return self.registration.showNotification(title, options);
    });

  event.waitUntil(showPromise);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url ?? "/";
  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(target);
            return client.focus();
          }
        }
        return clients.openWindow(target);
      })
  );
});
