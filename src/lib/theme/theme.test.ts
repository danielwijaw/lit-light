import { describe, expect, it } from 'vitest'
import { AA_TEXT, contrastRatio, luminance } from './contrast'
import {
  contrastFailures,
  DEFAULT_THEME,
  isThemeId,
  THEME_IDS,
  THEMES,
  themeStyle,
  type Theme,
} from './presets'

describe('contrast', () => {
  it('hitam/putih = 21:1 dan simetris', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5)
    expect(luminance('#ffffff')).toBeCloseTo(1, 5)
  })
  it('menolak format warna selain #rrggbb', () => {
    expect(() => luminance('red')).toThrow('#rrggbb')
  })
})

describe('preset tema', () => {
  it('ada 6 preset dan semuanya lolos WCAG AA', () => {
    expect(THEME_IDS).toHaveLength(6)
    for (const id of THEME_IDS) expect(contrastFailures(THEMES[id].theme), id).toEqual([])
  })
  it('krem kertas hanya milik Pelita', () => {
    for (const id of THEME_IDS) {
      if (id !== 'pelita') expect(THEMES[id].theme.surface).not.toBe('#FBF7F0')
    }
  })
  it('penjaga kontras melaporkan pasangan yang gagal', () => {
    const bad: Theme = { ...THEMES.pelita.theme, text: '#F0F0F0' }
    expect(contrastFailures(bad)).toContain('teks/permukaan')
    expect(AA_TEXT).toBe(4.5)
  })
  it('menghasilkan CSS variable dan memvalidasi id', () => {
    expect(themeStyle('laut')['--ll-primary']).toBe('#0B5C7A')
    expect(isThemeId('pelita')).toBe(true)
    expect(isThemeId('neon')).toBe(false)
    expect(DEFAULT_THEME).toBe('pelita')
  })
})

describe('globals.css (anti-drift)', () => {
  it('blok [data-theme] sama dengan preset', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/app/globals.css', 'utf8')
    const names: Record<string, keyof Theme> = {
      surface: 'surface',
      card: 'card',
      text: 'text',
      primary: 'primary',
      'on-primary': 'onPrimary',
      accent: 'accent',
      board: 'board',
      'on-board': 'onBoard',
    }
    for (const id of THEME_IDS) {
      const block = new RegExp(`\\[data-theme=["']${id}["']\\] \\{([^}]+)\\}`).exec(css)?.[1]
      expect(block, id).toBeDefined()
      for (const [cssName, key] of Object.entries(names)) {
        expect(block).toContain(`--ll-${cssName}: ${THEMES[id].theme[key].toLowerCase()};`)
      }
    }
  })
})
