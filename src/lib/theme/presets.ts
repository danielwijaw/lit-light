import { AA_TEXT, contrastRatio } from './contrast'

// Token tema (docs/design.md §2). Krem kertas hanya milik Pelita; preset lain memakai permukaan netral.
export type Theme = {
  surface: string // latar halaman
  card: string // panel/kartu
  text: string
  primary: string // warna utama (tombol, judul)
  onPrimary: string // teks di atas primary
  accent: string // aksen (papan, sorotan); bukan untuk teks kecil
  board: string // latar papan Minggu Ini
  onBoard: string
}

export const THEME_IDS = ['pelita', 'garam', 'zaitun', 'senja', 'laut', 'kayu-salib'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export const THEMES: Record<ThemeId, { label: string; theme: Theme }> = {
  pelita: {
    label: 'Pelita',
    theme: {
      surface: '#FBF7F0',
      card: '#FFFFFF',
      text: '#3B2A1C',
      primary: '#7A4A28',
      onPrimary: '#FFFFFF',
      accent: '#E8A33D',
      board: '#3B2A1C',
      onBoard: '#FBF7F0',
    },
  },
  garam: {
    label: 'Garam',
    theme: {
      surface: '#FFFFFF',
      card: '#F4F4F2',
      text: '#26272B',
      primary: '#1E3A5F',
      onPrimary: '#FFFFFF',
      accent: '#8FA3B8',
      board: '#1E3A5F',
      onBoard: '#FFFFFF',
    },
  },
  zaitun: {
    label: 'Zaitun',
    theme: {
      surface: '#F7F6EE',
      card: '#FFFFFF',
      text: '#2E2A1F',
      primary: '#4F5B26',
      onPrimary: '#FFFFFF',
      accent: '#A8B15A',
      board: '#3C4720',
      onBoard: '#F7F6EE',
    },
  },
  senja: {
    label: 'Senja',
    theme: {
      surface: '#FFF4EE',
      card: '#FFFFFF',
      text: '#3A2336',
      primary: '#8F3B2B',
      onPrimary: '#FFFFFF',
      accent: '#E58A6A',
      board: '#4A2A57',
      onBoard: '#FFF4EE',
    },
  },
  laut: {
    label: 'Laut',
    theme: {
      surface: '#FFFFFF',
      card: '#F1F6F8',
      text: '#12303D',
      primary: '#0B5C7A',
      onPrimary: '#FFFFFF',
      accent: '#E3CFA2',
      board: '#0B5C7A',
      onBoard: '#FFFFFF',
    },
  },
  'kayu-salib': {
    label: 'Kayu Salib',
    theme: {
      surface: '#1B1A19',
      card: '#262422',
      text: '#F1ECE4',
      primary: '#E2C27A',
      onPrimary: '#1B1A19',
      accent: '#C9A24B',
      board: '#E2C27A',
      onBoard: '#1B1A19',
    },
  },
}

export const DEFAULT_THEME: ThemeId = 'pelita'

export const isThemeId = (value: unknown): value is ThemeId =>
  THEME_IDS.includes(value as ThemeId)

/** Pasangan teks/latar yang wajib lolos WCAG AA (4,5:1). */
export function contrastFailures(theme: Theme): string[] {
  const pairs: [string, string, string][] = [
    ['teks/permukaan', theme.text, theme.surface],
    ['teks/kartu', theme.text, theme.card],
    ['utama/permukaan', theme.primary, theme.surface],
    ['teks-utama/utama', theme.onPrimary, theme.primary],
    ['teks-papan/papan', theme.onBoard, theme.board],
  ]
  return pairs.filter(([, fg, bg]) => contrastRatio(fg, bg) < AA_TEXT).map(([name]) => name)
}

/** Deklarasi CSS variable untuk satu tema. Nilai dari kode (bukan input pengguna), jadi aman disisipkan. */
export function themeStyle(id: ThemeId): Record<string, string> {
  const t = THEMES[id].theme
  return {
    '--ll-surface': t.surface,
    '--ll-card': t.card,
    '--ll-text': t.text,
    '--ll-primary': t.primary,
    '--ll-on-primary': t.onPrimary,
    '--ll-accent': t.accent,
    '--ll-board': t.board,
    '--ll-on-board': t.onBoard,
  }
}
