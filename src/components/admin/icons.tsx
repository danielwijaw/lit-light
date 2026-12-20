const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  bell: 'M6 9a6 6 0 1112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0',
  week: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  book: 'M4 4h10a4 4 0 014 4v12H8a4 4 0 01-4-4zM4 16a4 4 0 014-4h10',
  megaphone: 'M3 11v3l12 5V6zM15 9a3 3 0 010 6M6 14v5h3v-4',
  mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4',
  calendar: 'M4 6h16v14H4zM4 11h16M8 3v4M16 3v4',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z',
  users:
    'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M17 5a3 3 0 010 6M19 14c2 .7 3 2.5 3 5',
  userplus: 'M10 11a4 4 0 100-8 4 4 0 000 8zM3 21c0-4 3-7 7-7s7 3 7 7M19 8v6M16 11h6',
  group: 'M12 4l9 5-9 5-9-5zM6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5',
  hands:
    'M7 21V10a2 2 0 014 0v6M11 8V5a2 2 0 014 0v8M15 9a2 2 0 014 0v6c0 3-2 6-6 6H9c-2 0-3-1-4-3',
  inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  wallet: 'M3 7h16a2 2 0 012 2v10H5a2 2 0 01-2-2zM3 7l2-3h12v3M16 14h2',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.6 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 000 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.6-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  building: 'M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3M3 21h18',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  key: 'M14 10a5 5 0 11-2 4l-8 6v-3h3v-3h3l1-1',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9a1 1 0 100-2 1 1 0 000 2z',
  mail: 'M3 6h18v13H3zM3 7l9 7 9-7',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  logout: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',
  menu: 'M4 7h16M4 12h16M4 17h10',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
} as const
export type IconName = keyof typeof PATHS

/** Ikon garis 20 px yang ikut warna teks; dekoratif (label ada di teks di sebelahnya). */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
