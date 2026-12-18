import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TEXT_SIZE,
  isTextSize,
  churchDefaultSize,
  readTextSize,
  saveTextSize,
  TEXT_SIZE_KEY,
} from './text-size'

const mem = () => {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  }
}

describe('ukuran huruf', () => {
  it('bawaan Besar; membaca dan menyimpan pilihan yang valid', () => {
    const s = mem()
    expect(readTextSize(s)).toBe(DEFAULT_TEXT_SIZE)
    saveTextSize(s, 'sangat-besar')
    expect(s.getItem(TEXT_SIZE_KEY)).toBe('sangat-besar')
    expect(readTextSize(s)).toBe('sangat-besar')
  })
  it('tanpa pilihan jemaat, ukuran bawaan gereja berlaku; <html data-default-size> dibaca aman', () => {
    expect(readTextSize(mem(), 'sangat-besar')).toBe('sangat-besar')
    const s = mem()
    saveTextSize(s, 'normal')
    expect(readTextSize(s, 'sangat-besar')).toBe('normal')
    expect(churchDefaultSize({ dataset: { defaultSize: 'normal' } })).toBe('normal')
    expect(churchDefaultSize({ dataset: { defaultSize: 'x' } })).toBe(DEFAULT_TEXT_SIZE)
    expect(churchDefaultSize({ dataset: {} })).toBe(DEFAULT_TEXT_SIZE)
  })
  it('nilai tak dikenal diabaikan; penyimpanan yang error tidak membuat gagal', () => {
    const s = mem()
    s.setItem(TEXT_SIZE_KEY, 'raksasa')
    expect(readTextSize(s)).toBe('besar')
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(readTextSize(broken)).toBe('besar')
    expect(() => saveTextSize(broken, 'normal')).not.toThrow()
    expect(isTextSize('normal')).toBe(true)
    expect(isTextSize(1)).toBe(false)
  })
})

import { announceTextSize, applyTextSize, subscribeTextSize } from './text-size'

describe('ukuran huruf: DOM dan langganan', () => {
  it('menerapkan ke elemen akar', () => {
    const root = { dataset: {} as DOMStringMap }
    applyTextSize(root, 'normal')
    expect(root.dataset.size).toBe('normal')
  })
  it('langganan menerima kabar dan bisa dilepas', () => {
    const l = new Map<string, () => void>()
    const win = {
      addEventListener: (t: string, f: () => void) => void l.set(t, f),
      removeEventListener: (t: string) => void l.delete(t),
      dispatchEvent: (e: Event) => (l.get(e.type)?.(), true),
    }
    let n = 0
    const off = subscribeTextSize(win, () => n++)
    announceTextSize(win)
    expect(n).toBe(1)
    off()
    expect(l.size).toBe(0)
  })
})
