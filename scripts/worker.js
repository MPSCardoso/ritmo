const prefix = 'ritmo:' + self.registration.scope + ':'
const name = prefix + version
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(name)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(name)
      const res = await cache.match(request.mode === 'navigate' ? './index.html' : request, {
        ignoreSearch: true,
        ignoreVary: true,
      })
      return res || fetch(request)
    })(),
  )
})
