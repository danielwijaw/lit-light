import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

type Listener = (event: unknown) => void

// Cache palsu: nama → (kunci URL → Response). `Cache.match/delete` menerima string atau objek ber-`url`.
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>()
  const keyOf = (k: unknown) => {
    const raw = typeof k === 'string' ? k : (k as { url: string }).url
    return raw.startsWith('/') ? `https://lit.test${raw}` : raw // seperti Cache nyata: relatif terhadap skop SW
  }
  const open = async (name: string) => {
    const m = stores.get(name) ?? new Map<string, Response>()
    stores.set(name, m)
    return {
      match: async (k: unknown) => m.get(keyOf(k))?.clone(),
      put: async (k: unknown, r: Response) => void m.set(keyOf(k), r),
      delete: async (k: unknown) => m.delete(keyOf(k)),
      add: async (k: string) => void m.set(`https://lit.test${k}`, await fetchOk(k)),
      keys: async () => [...m.keys()].map((url) => ({ url })),
    }
  }
  const fetchOk = async (k: string) => new Response(`halaman ${k}`)
  return {
    stores,
    caches: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (n: string) => stores.delete(n),
    },
  }
}

function boot(fetchImpl: (r: unknown) => Promise<Response> = async () => new Response('ok')) {
  const listeners: Record<string, Listener> = {}
  const showNotification = vi.fn().mockResolvedValue(undefined)
  const openWindow = vi.fn().mockResolvedValue(undefined)
  const focus = vi.fn().mockResolvedValue('focused')
  const navigate = vi.fn()
  const windows: unknown[] = []
  const self = {
    addEventListener: (t: string, l: Listener) => (listeners[t] = l),
    skipWaiting: vi.fn(),
    clients: {
      claim: vi.fn(),
      matchAll: vi.fn().mockResolvedValue(windows),
      openWindow,
    },
    registration: { showNotification },
  }
  const fake = fakeCaches()
  const fetch = vi.fn(fetchImpl)
  Object.assign(self, { location: { origin: 'https://lit.test' } })
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    self,
    caches: fake.caches,
    fetch,
    Response,
    Headers,
    URL,
    Date,
    Number,
  })
  return { listeners, showNotification, openWindow, focus, navigate, windows, self, fetch, ...fake }
}
const pushEvent = (json: () => unknown) => {
  let p: Promise<unknown> = Promise.resolve()
  return { data: { json }, waitUntil: (x: Promise<unknown>) => (p = x), done: () => p }
}

describe('service worker push', () => {
  it('menampilkan notifikasi dari muatan; judul bawaan; tipe salah diabaikan', async () => {
    const { listeners, showNotification } = boot()
    const e = pushEvent(() => ({ title: 'Renungan', body: 'Isi', tag: 'r', url: '/renungan/1' }))
    listeners.push(e)
    await e.done()
    expect(showNotification).toHaveBeenCalledWith('Renungan', {
      body: 'Isi',
      tag: 'r',
      icon: '/icon-192.png',
      data: { url: '/renungan/1' },
    })
    const bad = pushEvent(() => ({ title: 5, body: 7, tag: 1, url: 9 }))
    listeners.push(bad)
    await bad.done()
    expect(showNotification).toHaveBeenLastCalledWith('Lit Light', {
      body: '',
      tag: undefined,
      icon: '/icon-192.png',
      data: { url: '/' },
    })
  })
  it('muatan bukan JSON atau tanpa data tetap menampilkan notifikasi bawaan', async () => {
    const { listeners, showNotification } = boot()
    const e = pushEvent(() => {
      throw new Error('bukan json')
    })
    listeners.push(e)
    await e.done()
    const none = { waitUntil: (x: Promise<unknown>) => x }
    listeners.push(none)
    expect(showNotification).toHaveBeenCalledTimes(2)
  })
})

// Respons jaringan same-origin bertipe `basic`; `new Response` biasa bertipe `default`.
const basic = (body: string, init?: ResponseInit) =>
  Object.defineProperty(new Response(body, init), 'type', { value: 'basic' }) as Response

describe('service worker cache offline', () => {
  const nav = (path: string, init: { method?: string; mode?: string } = {}) => {
    const respondWith = vi.fn()
    return {
      respondWith,
      request: { url: `https://lit.test${path}`, method: 'GET', mode: 'navigate', ...init },
    }
  }
  const run = async (b: ReturnType<typeof boot>, path: string, init = {}) => {
    const e = nav(path, init)
    b.listeners.fetch(e)
    return e.respondWith.mock.calls[0] ? await e.respondWith.mock.calls[0][0] : undefined
  }
  const text = async (r: Response | undefined) => r?.text()
  const pages = (b: ReturnType<typeof boot>) => b.stores.get('ll-pages-v1')!

  it('install menyimpan halaman offline lalu langsung aktif; gagal menyimpan tidak menggagalkan', async () => {
    const b = boot()
    let p: unknown
    b.listeners.install({ waitUntil: (x: unknown) => (p = x) })
    await p
    expect([...pages(b).keys()]).toEqual(['https://lit.test/offline'])
    expect(b.self.skipWaiting).toHaveBeenCalled()
    const bad = boot()
    bad.stores.set('ll-pages-v1', new Map())
    const broken = {
      ...bad.caches,
      open: async () => ({ add: async () => Promise.reject(new Error('x')) }),
    }
    // cache yang gagal menambah tetap berujung skipWaiting
    const again = boot()
    again.self.skipWaiting.mockClear()
    Object.assign(again.caches, { open: broken.open })
    let q: unknown
    again.listeners.install({ waitUntil: (x: unknown) => (q = x) })
    await q
    expect(again.self.skipWaiting).toHaveBeenCalled()
  })

  it('activate membuang cache halaman versi lama saja, lalu mengambil alih', async () => {
    const b = boot()
    b.stores.set('ll-pages-v0', new Map())
    b.stores.set('ll-pages-v1', new Map())
    b.stores.set('lain', new Map())
    let p: unknown
    b.listeners.activate({ waitUntil: (x: unknown) => (p = x) })
    await p
    expect([...b.stores.keys()].sort()).toEqual(['lain', 'll-pages-v1'])
    expect(b.self.clients.claim).toHaveBeenCalled()
  })

  it('tidak menyentuh permintaan selain navigasi GET ke jalur daftar putih', async () => {
    const b = boot()
    for (const path of [
      '/admin',
      '/admin/jemaat',
      '/saya',
      '/tautan/abc',
      '/ajukan/status',
      '/api/cron/harian',
      '/media/abc',
      '/renungan/00000000-0000-4000-8000-000000000001',
      '/?x=1',
      '/kalender?y=2',
      '/offline',
    ])
      expect(await run(b, path), path).toBeUndefined()
    expect(await run(b, '/', { method: 'POST' })).toBeUndefined()
    expect(await run(b, '/', { mode: 'cors' })).toBeUndefined()
    const e = {
      respondWith: vi.fn(),
      request: { url: 'https://lain.example/', method: 'GET', mode: 'navigate' },
    }
    b.listeners.fetch(e)
    expect(e.respondWith).not.toHaveBeenCalled()
    expect(b.fetch).not.toHaveBeenCalled()
    expect(b.stores.size).toBe(0)
  })

  it('jaringan lebih dulu: halaman publik disimpan, lalu dilayani saat offline', async () => {
    let online = true
    const b = boot(async () => {
      if (!online) throw new Error('putus')
      return basic('beranda segar')
    })
    for (const path of [
      '/',
      '/kalender',
      '/warta',
      '/renungan',
      '/pengumuman',
      '/khotbah',
      '/komsel',
    ]) {
      online = true
      expect(await text(await run(b, path))).toBe('beranda segar')
      online = false
      expect(await text(await run(b, path)), path).toBe('beranda segar')
    }
    expect(pages(b).size).toBe(7)
  })

  it('tak disimpan: status bukan 200, dialihkan; tanpa cache jatuh ke halaman offline', async () => {
    const redirected = basic('x')
    Object.defineProperty(redirected, 'redirected', { value: true })
    const queue: Response[] = [basic('x', { status: 500 }), redirected]
    let online = true
    const b = boot(async () => {
      if (!online) throw new Error('putus')
      return queue.shift() ?? basic('ok')
    })
    await run(b, '/')
    await run(b, '/')
    expect(pages(b)?.size ?? 0).toBe(0)
    online = false
    expect((await run(b, '/')) instanceof Response && (await run(b, '/')).type).toBe('error')
    pages(b).set('https://lit.test/offline', new Response('sedang offline'))
    expect(await text(await run(b, '/'))).toBe('sedang offline')
  })

  it('salinan lebih dari 7 hari tidak dipakai dan dibuang', async () => {
    let online = true
    const b = boot(async () => {
      if (!online) throw new Error('putus')
      return basic('lama')
    })
    await run(b, '/')
    pages(b).set('https://lit.test/offline', new Response('sedang offline'))
    online = false
    const real = Date.now
    Date.now = () => real() + 8 * 24 * 3600_000
    try {
      expect(await text(await run(b, '/'))).toBe('sedang offline')
      expect(pages(b).has('https://lit.test/')).toBe(false)
    } finally {
      Date.now = real
    }
  })
})

describe('service worker klik', () => {
  const click = (url: unknown) => {
    const close = vi.fn()
    let p: Promise<unknown> = Promise.resolve()
    return {
      close,
      notification: { close, data: url === undefined ? undefined : { url } },
      waitUntil: (x: Promise<unknown>) => (p = x),
      done: () => p,
    }
  }
  it('membuka jendela baru bila belum ada; tautan keluar/protocol-relative dialihkan ke beranda', async () => {
    const { listeners, openWindow } = boot()
    for (const [input, out] of [
      ['/renungan/1', '/renungan/1'],
      ['https://evil.example', '/'],
      ['//evil.example', '/'],
      [undefined, '/'],
      [42, '/'],
    ] as const) {
      const e = click(input)
      listeners.notificationclick(e)
      await e.done()
      expect(e.close).toHaveBeenCalled()
      expect(openWindow).toHaveBeenLastCalledWith(out)
    }
  })
  it('memakai jendela yang sudah terbuka', async () => {
    const { listeners, self, openWindow } = boot()
    const win = { focus: vi.fn().mockResolvedValue('f'), navigate: vi.fn() }
    self.clients.matchAll.mockResolvedValue([win])
    const e = click('/pengumuman')
    listeners.notificationclick(e)
    await e.done()
    expect(win.navigate).toHaveBeenCalledWith('/pengumuman')
    expect(win.focus).toHaveBeenCalled()
    expect(openWindow).not.toHaveBeenCalled()
    self.clients.matchAll.mockResolvedValue([{ navigate: vi.fn() }])
    const e2 = click('/x')
    listeners.notificationclick(e2)
    await e2.done()
    expect(openWindow).toHaveBeenCalledWith('/x')
  })
})
