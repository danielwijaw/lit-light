import { describe, expect, it } from 'vitest'
import { ogCard, OG_SIZE, STORY_SIZE, storyImage } from './image'

const PNG = [0x89, 0x50, 0x4e, 0x47]

describe('gambar warta', () => {
  it('story 9:16 → PNG tak di-cache bersama; semua jenis kartu dan tema', async () => {
    const page = {
      sections: [
        {
          layout: 'list' as const,
          tone: 'light' as const,
          title: 'Ibadah',
          rows: [{ a: 'x', b: 'y' }, { a: 'z' }],
        },
        {
          layout: 'table' as const,
          tone: 'light' as const,
          title: 'Penata',
          rows: [{ a: 'Singer', b: 'Budi' }],
        },
        {
          layout: 'split' as const,
          tone: 'dark' as const,
          title: 'Ultah',
          rows: [{ a: '21 Des', b: 'Ibu A' }],
          note: 'catatan',
        },
      ],
    }
    for (const theme of ['pelita', 'laut'] as const) {
      const res = storyImage(page, 0, 3, { churchName: 'Gereja', startsOn: '2026-12-14', theme })
      expect(res.headers.get('content-type')).toBe('image/png')
      expect(res.headers.get('cache-control')).toBe('private, no-store')
      const bytes = new Uint8Array(await res.arrayBuffer())
      expect([...bytes.slice(0, 4)]).toEqual(PNG)
      const dv = new DataView(bytes.buffer)
      expect([dv.getUint32(16), dv.getUint32(20)]).toEqual([STORY_SIZE.width, STORY_SIZE.height])
    }
  })
  it('kartu OG 1200×630, dengan dan tanpa catatan', async () => {
    for (const note of ['', 'Adven IV']) {
      const bytes = new Uint8Array(await ogCard('Warta', 'Gereja', note).arrayBuffer())
      const dv = new DataView(bytes.buffer)
      expect([dv.getUint32(16), dv.getUint32(20)]).toEqual([OG_SIZE.width, OG_SIZE.height])
    }
  })
})
