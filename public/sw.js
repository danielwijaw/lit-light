// Service worker Lit Light: push, klik notifikasi, dan cache offline halaman publik (D-76).
// Cache HANYA untuk halaman publik non-personal di daftar putih `CACHEABLE` (jalur persis, tanpa query). Halaman
// pengurus (/admin), data pribadi (/saya, /tautan, status pengajuan), API, dan berkas /media tidak pernah disentuh:
// permintaannya dilewatkan ke jaringan tanpa respondWith. Tidak memeriksa Cache-Control: halaman publik memang
// membawa `no-store` (bagian dinamis PPR), jadi daftar putih jalur yang menjadi pagar utama.
const PAGE_CACHE = 'll-pages-v1'
const OFFLINE_URL = '/offline'
// Daftar putih yang pendek ini sekaligus membatasi jumlah entri cache (satu per jalur).
const CACHEABLE = ['/', '/kalender', '/warta', '/renungan', '/pengumuman', '/khotbah', '/komsel']
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const STAMP = 'x-ll-cached-at'

const isCacheable = (url) =>
  url.origin === self.location.origin && url.search === '' && CACHEABLE.includes(url.pathname)

async function store(cache, key, res) {
  const headers = new Headers(res.headers)
  headers.set(STAMP, String(Date.now()))
  await cache.put(
    key,
    new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers }),
  )
}

async function handle(request, url) {
  const cache = await caches.open(PAGE_CACHE)
  const key = url.origin + url.pathname
  try {
    const res = await fetch(request)
    if (res.status === 200 && res.type === 'basic' && !res.redirected) await store(cache, key, res.clone())
    return res
  } catch {
    const hit = await cache.match(key)
    if (hit && Date.now() - Number(hit.headers.get(STAMP)) < MAX_AGE_MS) return hit
    if (hit) await cache.delete(key)
    return (await cache.match(OFFLINE_URL)) || Response.error()
  }
}

self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(PAGE_CACHE)
      .then((c) => c.add(OFFLINE_URL))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((n) => n.startsWith('ll-pages-') && n !== PAGE_CACHE).map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.mode !== 'navigate') return
  const url = new URL(request.url)
  if (isCacheable(url)) event.respondWith(handle(request, url))
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'Lit Light'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : '',
      tag: typeof data.tag === 'string' ? data.tag : undefined,
      icon: '/icon-192.png',
      data: { url: typeof data.url === 'string' ? data.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const raw = (event.notification.data && event.notification.data.url) || '/'
  // Hanya jalur di situs ini; tautan keluar diabaikan.
  const path = typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.navigate(path)
          return c.focus()
        }
      }
      return self.clients.openWindow(path)
    }),
  )
})
