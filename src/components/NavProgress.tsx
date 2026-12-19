'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef } from 'react'

// Bar progres tipis di atas layar (gaya YouTube): tampil bila berpindah halaman atau ada permintaan jaringan
// (Server Action, API) yang lebih lama dari ~120 ms, supaya tidak dikira macet. Tidak ada status React:
// lebar diatur lewat CSSOM (ref) karena CSP admin melarang atribut style inline.
const SHOW_AFTER_MS = 120
const TRICKLE_MS = 220
const SAFETY_MS = 15_000 // jaring pengaman: bar tak pernah menggantung

/** Permintaan latar (prefetch Next, service worker) tidak ikut dihitung. */
export function isBackgroundRequest(input: RequestInfo | URL, init?: RequestInit): boolean {
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined),
  )
  if (headers.has('next-router-prefetch')) return true
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return /\/sw\.js(\?|$)/.test(url)
}

/** Klik tautan yang memang berpindah halaman di tab ini? */
export function isInternalNavigation(event: MouseEvent, here: URL): boolean {
  if (event.defaultPrevented || event.button !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  const anchor = (event.target as Element | null)?.closest?.('a')
  if (!anchor?.href || anchor.hasAttribute('download')) return false
  if (anchor.target && anchor.target !== '_self') return false
  const to = new URL(anchor.href, here)
  if (to.origin !== here.origin) return false
  return to.pathname + to.search !== here.pathname + here.search
}

function Bar() {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const barRef = useRef<HTMLDivElement>(null)
  const ctl = useRef<{ end: () => void; navDone: () => void } | null>(null)

  useEffect(() => {
    const el = barRef.current
    if (!el) return
    let inflight = 0
    let navPending = false
    let value = 0
    let showTimer: ReturnType<typeof setTimeout> | undefined
    let trickle: ReturnType<typeof setInterval> | undefined
    let hideTimer: ReturnType<typeof setTimeout> | undefined
    let safety: ReturnType<typeof setTimeout> | undefined

    const paint = (v: number, visible: boolean) => {
      value = v
      el.style.transform = `scaleX(${v / 100})`
      el.dataset.visible = visible ? 'true' : 'false'
      el.parentElement?.setAttribute('aria-valuenow', String(Math.round(v)))
    }
    const busy = () => inflight > 0 || navPending
    const begin = () => {
      clearTimeout(hideTimer)
      if (trickle || showTimer) return
      showTimer = setTimeout(() => {
        showTimer = undefined
        if (!busy()) return
        paint(10, true)
        trickle = setInterval(() => paint(value + (92 - value) * 0.1, true), TRICKLE_MS)
      }, SHOW_AFTER_MS)
    }
    const finish = () => {
      if (busy()) return
      clearTimeout(showTimer)
      showTimer = undefined
      clearTimeout(safety)
      if (!trickle) return
      clearInterval(trickle)
      trickle = undefined
      paint(100, true)
      hideTimer = setTimeout(() => paint(0, false), 220)
    }

    const onClick = (event: MouseEvent) => {
      if (!isInternalNavigation(event, new URL(window.location.href))) return
      navPending = true
      clearTimeout(safety)
      safety = setTimeout(() => {
        navPending = false
        inflight = 0
        finish()
      }, SAFETY_MS)
      begin()
    }
    document.addEventListener('click', onClick, true)

    const nativeFetch = window.fetch
    window.fetch = async (input, init) => {
      if (isBackgroundRequest(input, init)) return nativeFetch.call(window, input, init)
      inflight += 1
      begin()
      try {
        return await nativeFetch.call(window, input, init)
      } finally {
        inflight = Math.max(0, inflight - 1)
        finish()
      }
    }

    ctl.current = {
      end: finish,
      navDone: () => {
        navPending = false
        finish()
      },
    }
    return () => {
      document.removeEventListener('click', onClick, true)
      window.fetch = nativeFetch
      for (const t of [showTimer, hideTimer, safety]) clearTimeout(t)
      clearInterval(trickle)
      ctl.current = null
    }
  }, [])

  // Halaman (atau query) sudah berganti = perpindahan selesai.
  useEffect(() => {
    ctl.current?.navDone()
  }, [pathname, search])

  return (
    <div
      role="progressbar"
      aria-label="Memuat halaman"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      className="top-progress print:hidden"
    >
      <div ref={barRef} className="top-progress-bar" data-visible="false" />
    </div>
  )
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  )
}
