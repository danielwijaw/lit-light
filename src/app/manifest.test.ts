import { describe, expect, it } from 'vitest'
import manifest from './manifest'

describe('manifest PWA', () => {
  it('bisa dipasang: standalone, ikon 192/512 PNG, bahasa Indonesia, mulai dari beranda', () => {
    const m = manifest()
    expect(m).toMatchObject({ display: 'standalone', start_url: '/', scope: '/', lang: 'id' })
    expect(m.icons?.map((i) => i.sizes)).toEqual(['192x192', '512x512'])
    expect(m.icons?.every((i) => i.type === 'image/png' && String(i.src).startsWith('/'))).toBe(
      true,
    )
  })
})
