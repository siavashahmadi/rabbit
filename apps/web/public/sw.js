// Rabbit PWA Service Worker
const CACHE_NAME = 'rabbit-v1'

// On install: cache the app shell
self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['/', '/index.html']).catch(() => {
        // Gracefully handle missing files during dev
      }),
    ),
  )
})

// On activate: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  )
  self.clients.claim()
})

// Fetch strategy:
// - Supabase API calls → network-first, fall through on failure
// - Everything else → stale-while-revalidate (serve cached, update in background)
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET and chrome-extension requests
  if (request.method !== 'GET' || url.protocol === 'chrome-extension:') return

  // Supabase API → network-first
  if (url.hostname.endsWith('.supabase.co')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache successful GET API responses for offline fallback
          if (response.ok) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then((c) => c.put(request, clone))
          }
          return response
        })
        .catch(() => caches.match(request)),
    )
    return
  }

  // App shell and static assets → stale-while-revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request)
      const networkFetch = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone())
        return response
      })
      return cached ?? networkFetch
    }),
  )
})

// Background Sync — triggered by the app when back online
self.addEventListener('sync', (event) => {
  if (event.tag === 'rabbit-queue-flush') {
    // The app handles the actual flush via the online event listener
    // This is a fallback for browsers that support Background Sync
    event.waitUntil(
      self.clients.matchAll().then((clients) =>
        clients.forEach((client) => client.postMessage({ type: 'FLUSH_QUEUE' })),
      ),
    )
  }
})
