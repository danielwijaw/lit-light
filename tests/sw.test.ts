import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

type Listener = (event: unknown) => void
function boot() {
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
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self })
  return { listeners, showNotification, openWindow, focus, navigate, windows, self }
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
  it('install & activate langsung aktif', async () => {
    const { listeners, self } = boot()
    listeners.install({})
    expect(self.skipWaiting).toHaveBeenCalled()
    let p: unknown
    listeners.activate({ waitUntil: (x: unknown) => (p = x) })
    await p
    expect(self.clients.claim).toHaveBeenCalled()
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
