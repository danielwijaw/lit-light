import { AA_TEXT, contrastRatio } from './contrast'

// Token tema (docs/design.md §2 dan §8): nilai persis kanvas desain v2. Krem kertas hanya milik Pelita; preset lain memakai permukaan netral.
export type Theme = {
  surface: string // latar halaman
  card: string // panel/kartu lembut
  text: string // tinta
  muted: string // teks pendamping
  primary: string // warna utama (tombol, tautan, judul)
  onPrimary: string // teks di atas primary
  soft: string // latar tombol sekunder/chip
  onSoft: string // teks di atas soft
  line: string // garis pemisah
  accent: string // aksen (tombol di papan, sorotan); bukan untuk teks kecil
  onAccent: string // teks di atas accent
  board: string // latar papan Minggu Ini (deep)
  onBoard: string // teks utama di papan
  boardMuted: string // label kecil di papan
  boardSoft: string // teks pendamping di papan
  boardPanel: string // panel di dalam papan (kotak jam)
  boardTile: string // latar ubin angka
}

export const THEME_IDS = ['pelita', 'garam', 'zaitun', 'senja', 'laut', 'kayu-salib'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export const THEMES: Record<ThemeId, { label: string; theme: Theme }> = {
  pelita: {
    label: 'Pelita',
    theme: {
      surface: '#FBF7F0',
      card: '#F4ECDF',
      text: '#3B2616',
      muted: '#5C4636',
      primary: '#8A5A36',
      onPrimary: '#FFFFFF',
      soft: '#F4ECDF',
      onSoft: '#3B2616',
      line: '#EADFCD',
      accent: '#E8A33D',
      onAccent: '#3B2616',
      board: '#5B3A22',
      onBoard: '#FBF7F0',
      boardMuted: '#EAD9BF',
      boardSoft: '#EAD9BF',
      boardPanel: '#8A5A36',
      boardTile: '#3B2616',
    },
  },
  garam: {
    label: 'Garam',
    theme: {
      surface: '#FFFFFF',
      card: '#F2F1EE',
      text: '#1E2328',
      muted: '#4F5660',
      primary: '#2F4A6B',
      onPrimary: '#FFFFFF',
      soft: '#E7ECF2',
      onSoft: '#1F334C',
      line: '#E4E3DF',
      accent: '#C9A66B',
      onAccent: '#1F334C',
      board: '#1F334C',
      onBoard: '#FFFFFF',
      boardMuted: '#B8C4D4',
      boardSoft: '#D3DBE6',
      boardPanel: '#2F4A6B',
      boardTile: '#15243A',
    },
  },
  zaitun: {
    label: 'Zaitun',
    theme: {
      surface: '#FAF8F1',
      card: '#EEEADB',
      text: '#2C2A1E',
      muted: '#5A5840',
      primary: '#5E6B3A',
      onPrimary: '#FFFFFF',
      soft: '#E4E7D0',
      onSoft: '#3E4826',
      line: '#E2DEC9',
      accent: '#D1A556',
      onAccent: '#2C2A1E',
      board: '#3E4826',
      onBoard: '#FAF8F1',
      boardMuted: '#C5CBA6',
      boardSoft: '#DADEC2',
      boardPanel: '#5E6B3A',
      boardTile: '#2A3318',
    },
  },
  senja: {
    label: 'Senja',
    theme: {
      surface: '#FFF6F0',
      card: '#F8E5DA',
      text: '#3A2228',
      muted: '#6A4A4F',
      primary: '#A4492E',
      onPrimary: '#FFFFFF',
      soft: '#F5DDD0',
      onSoft: '#4E2A4F',
      line: '#EFD6C8',
      accent: '#F0A383',
      onAccent: '#4E2A4F',
      board: '#4E2A4F',
      onBoard: '#FFF6F0',
      boardMuted: '#D9BFD4',
      boardSoft: '#EAD6E4',
      boardPanel: '#6B3B6C',
      boardTile: '#371C38',
    },
  },
  laut: {
    label: 'Laut',
    theme: {
      surface: '#FFFFFF',
      card: '#F3F7F8',
      text: '#16303D',
      muted: '#4E6470',
      primary: '#1F5F7A',
      onPrimary: '#FFFFFF',
      soft: '#E6F0F3',
      onSoft: '#143F52',
      line: '#E3ECEF',
      accent: '#E2C394',
      onAccent: '#143F52',
      board: '#143F52',
      onBoard: '#F5EBD6',
      boardMuted: '#B9CDD4',
      boardSoft: '#D5E2E6',
      boardPanel: '#1F5F7A',
      boardTile: '#0E2C3A',
    },
  },
  'kayu-salib': {
    label: 'Kayu Salib',
    theme: {
      surface: '#1F1A16',
      card: '#2B241E',
      text: '#F3EADB',
      muted: '#CDBFA8',
      primary: '#D9B26A',
      onPrimary: '#1F1A16',
      soft: '#3A3029',
      onSoft: '#F3EADB',
      line: '#3A3029',
      accent: '#D9B26A',
      onAccent: '#1F1A16',
      board: '#3A3029',
      onBoard: '#F3EADB',
      boardMuted: '#CDBFA8',
      boardSoft: '#DCCFB8',
      boardPanel: '#4A3D33',
      boardTile: '#17130F',
    },
  },
}

export const DEFAULT_THEME: ThemeId = 'pelita'

export const isThemeId = (value: unknown): value is ThemeId => THEME_IDS.includes(value as ThemeId)

/** Pasangan teks/latar yang wajib lolos WCAG AA (4,5:1). */
export function contrastFailures(theme: Theme): string[] {
  const pairs: [string, string, string][] = [
    ['teks/permukaan', theme.text, theme.surface],
    ['teks/kartu', theme.text, theme.card],
    ['utama/permukaan', theme.primary, theme.surface],
    ['teks-utama/utama', theme.onPrimary, theme.primary],
    ['teks-papan/papan', theme.onBoard, theme.board],
    ['pendamping/permukaan', theme.muted, theme.surface],
    ['pendamping/kartu', theme.muted, theme.card],
    ['teks-lembut/lembut', theme.onSoft, theme.soft],
    ['label-papan/papan', theme.boardMuted, theme.board],
    ['pendamping-papan/papan', theme.boardSoft, theme.board],
    ['teks-papan/ubin', theme.onBoard, theme.boardTile],
    ['teks-aksen/aksen', theme.onAccent, theme.accent],
  ]
  return pairs.filter(([, fg, bg]) => contrastRatio(fg, bg) < AA_TEXT).map(([name]) => name)
}

/** Deklarasi CSS variable untuk satu tema. Nilai dari kode (bukan input pengguna), jadi aman disisipkan. */
export function themeStyle(id: ThemeId): Record<string, string> {
  const t = THEMES[id].theme
  return Object.fromEntries(
    (Object.keys(t) as (keyof Theme)[]).map((k) => [`--ll-${cssName(k)}`, t[k]]),
  )
}

/** `onPrimary` → `on-primary` (nama variabel CSS). */
export const cssName = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
