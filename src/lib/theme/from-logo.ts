import sharp from 'sharp'
import { THEMES, THEME_IDS, type ThemeId } from './presets'

type Rgb = [number, number, number]
const hex = (h: string): Rgb => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as Rgb
const dist = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

/** Preset yang warna utamanya paling dekat. Hanya memilih dari 6 preset yang sudah lolos cek kontras, bukan warna bebas. */
export function nearestTheme(rgb: Rgb): ThemeId {
  let best: ThemeId = THEME_IDS[0]
  let bestD = Infinity
  for (const id of THEME_IDS) {
    const d = dist(rgb, hex(THEMES[id].theme.primary))
    if (d < bestD) [best, bestD] = [id, d]
  }
  return best
}

/**
 * Warna dominan logo: rata-rata piksel buram yang berwarna (bukan putih/abu), diberi bobot kejenuhan.
 * Logo nyaris tanpa warna (hitam-putih) → `null`, supaya pengurus memilih sendiri.
 */
export async function dominantColor(image: Uint8Array): Promise<Rgb | null> {
  const { data, info } = await sharp(image)
    .resize(32, 32, { fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let r = 0
  let g = 0
  let b = 0
  let w = 0
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i + 3] < 128) continue
    const [pr, pg, pb] = [data[i], data[i + 1], data[i + 2]]
    const sat = Math.max(pr, pg, pb) - Math.min(pr, pg, pb)
    if (sat < 30) continue // putih, hitam, abu
    r += pr * sat
    g += pg * sat
    b += pb * sat
    w += sat
  }
  return w === 0 ? null : [Math.round(r / w), Math.round(g / w), Math.round(b / w)]
}

export async function suggestThemeFromLogo(image: Uint8Array): Promise<ThemeId | null> {
  const c = await dominantColor(image)
  return c ? nearestTheme(c) : null
}
