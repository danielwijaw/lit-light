import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { dominantColor, nearestTheme, suggestThemeFromLogo } from './from-logo'

const solid = (color: string, extra?: { w: number; bg: string }) =>
  sharp({ create: { width: 40, height: 40, channels: 3, background: color } })
    .composite(
      extra
        ? [
            {
              input: {
                create: { width: extra.w, height: 40, channels: 3, background: extra.bg },
              },
              left: 0,
              top: 0,
            },
          ]
        : [],
    )
    .png()
    .toBuffer()

describe('warna logo → preset', () => {
  it('warna terdekat dipetakan ke preset', () => {
    expect(nearestTheme([31, 95, 122])).toBe('laut')
    expect(nearestTheme([138, 90, 54])).toBe('pelita')
    expect(nearestTheme([94, 107, 58])).toBe('zaitun')
    expect(nearestTheme([164, 73, 46])).toBe('senja')
  })
  it('warna dominan mengabaikan putih/abu; logo hitam-putih → tanpa saran', async () => {
    const c = await dominantColor(await solid('#ffffff', { w: 12, bg: '#a4492e' }))
    expect(c?.map((v, i) => Math.abs(v - [164, 73, 46][i]) < 8)).toEqual([true, true, true])
    expect(await suggestThemeFromLogo(await solid('#ffffff', { w: 12, bg: '#a4492e' }))).toBe(
      'senja',
    )
    expect(await dominantColor(await solid('#808080'))).toBeNull()
    expect(await suggestThemeFromLogo(await solid('#000000'))).toBeNull()
  })
})
