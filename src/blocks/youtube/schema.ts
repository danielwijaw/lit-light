import { z } from 'zod'

/** Ambil ID video dari tautan youtube.com/watch?v=, youtu.be/, /live/, /shorts/, /embed/. Selain itu: ''. */
export function youtubeId(raw: string): string {
  try {
    const u = new URL(raw.trim())
    const host = u.hostname.replace(/^(www|m)\./, '')
    let id = ''
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
    else if (host === 'youtube.com') {
      const m = /^\/(?:live|shorts|embed)\/([^/]+)/.exec(u.pathname)
      id = m ? m[1] : u.pathname === '/watch' ? (u.searchParams.get('v') ?? '') : ''
    }
    return /^[\w-]{11}$/.test(id) ? id : ''
  } catch {
    return ''
  }
}

// Hanya ID yang disimpan; ditampilkan sebagai tautan (bukan iframe) agar CSP tetap ketat dan tanpa pelacak pihak ketiga.
export const schema = z.object({
  title: z.string().trim().max(100),
  videoId: z.string().regex(/^[\w-]{11}$/),
})
export const defaults = { title: '', videoId: '' }
export const fromForm = (get: (f: string) => string) => ({
  title: get('title'),
  videoId: youtubeId(get('url')),
})
