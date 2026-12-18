export const TEXT_SIZES = ['normal', 'besar', 'sangat-besar'] as const
export type TextSize = (typeof TEXT_SIZES)[number]

/** Bawaan "Besar" (18px, design.md §3). Pilihan jemaat hanya di peramban (localStorage), tidak dikirim ke server. */
export const DEFAULT_TEXT_SIZE: TextSize = 'besar'
export const TEXT_SIZE_KEY = 'll-text-size'

export const TEXT_SIZE_LABELS: Record<TextSize, string> = {
  normal: 'Normal',
  besar: 'Besar',
  'sangat-besar': 'Sangat besar',
}

export const isTextSize = (v: unknown): v is TextSize => TEXT_SIZES.includes(v as TextSize)

/** Pilihan di peramban; bila belum ada, ukuran bawaan gereja (`fallback`). */
export function readTextSize(
  storage: Pick<Storage, 'getItem'>,
  fallback: TextSize = DEFAULT_TEXT_SIZE,
): TextSize {
  try {
    const v = storage.getItem(TEXT_SIZE_KEY)
    return isTextSize(v) ? v : fallback
  } catch {
    return fallback
  }
}

/** Ukuran bawaan gereja yang dipasang layout di `<html data-default-size>`. */
export function churchDefaultSize(root: { dataset: DOMStringMap }): TextSize {
  const v = root.dataset.defaultSize
  return isTextSize(v) ? v : DEFAULT_TEXT_SIZE
}

export function saveTextSize(storage: Pick<Storage, 'setItem'>, size: TextSize) {
  try {
    storage.setItem(TEXT_SIZE_KEY, size)
  } catch {
    // mode privat/penyimpanan penuh: pilihan tetap berlaku sampai halaman ditutup
  }
}

const EVENT = 'll-text-size'

/** Pasang ke <html> agar CSS `html[data-size]` berlaku. */
export function applyTextSize(root: { dataset: DOMStringMap }, size: TextSize) {
  root.dataset.size = size
}

/** Untuk useSyncExternalStore: perubahan dari tab lain (`storage`) maupun tab ini (event kustom). */
type Target = {
  addEventListener(type: string, cb: () => void): void
  removeEventListener(type: string, cb: () => void): void
}

export function subscribeTextSize(win: Target, cb: () => void) {
  win.addEventListener('storage', cb)
  win.addEventListener(EVENT, cb)
  return () => {
    win.removeEventListener('storage', cb)
    win.removeEventListener(EVENT, cb)
  }
}

export const announceTextSize = (win: Pick<Window, 'dispatchEvent'>) =>
  win.dispatchEvent(new Event(EVENT))
