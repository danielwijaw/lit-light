import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { ogCard, OG_SIZE, STORY_SIZE, storyImage, verseCard } from './image'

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

describe('story halaman manual', () => {
  const dv = async (res: Response) => {
    const bytes = new Uint8Array(await res.arrayBuffer())
    return { bytes, dv: new DataView(bytes.buffer) }
  }
  it('dengan foto, tanpa foto, dan foto gagal dimuat tetap jadi PNG 1080×1920', async () => {
    const jpeg = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#2a7' },
    })
      .jpeg()
      .toBuffer()
    const manual = {
      title: 'Renungan',
      body: 'Teks\nbaris dua',
      image: { mediaId: 'm1', width: 800, height: 600 },
    }
    const meta = { churchName: 'Gereja', startsOn: '2026-12-14', theme: 'pelita' as const }
    const withPhoto = await dv(
      storyImage({ sections: [], manual }, 0, 1, {
        ...meta,
        images: { m1: `data:image/jpeg;base64,${jpeg.toString('base64')}` },
      }),
    )
    const noPhoto = await dv(storyImage({ sections: [], manual }, 0, 1, meta))
    const plain = await dv(
      storyImage({ sections: [], manual: { ...manual, image: null, body: '' } }, 0, 1, meta),
    )
    for (const r of [withPhoto, noPhoto, plain]) {
      expect([...r.bytes.slice(0, 4)]).toEqual(PNG)
      expect([r.dv.getUint32(16), r.dv.getUint32(20)]).toEqual([1080, 1920])
    }
    // foto benar-benar tergambar: berkasnya lebih besar daripada versi tanpa foto
    expect(withPhoto.bytes.length).toBeGreaterThan(noPhoto.bytes.length)
  })
})

describe('kartu ayat 9:16 dan kartu OG dengan foto (12b)', () => {
  const v = {
    quote: 'TUHAN adalah gembalaku, takkan kekurangan aku.',
    ref: 'Mazmur 23:1',
    attribution: 'Alkitab TB',
    title: 'Cukup untuk hari ini',
    churchName: 'Gereja Uji',
    theme: 'pelita' as const,
  }
  const size = async (res: Response) => {
    const bytes = new Uint8Array(await res.arrayBuffer())
    const dv = new DataView(bytes.buffer)
    return { bytes, w: dv.getUint32(16), h: dv.getUint32(20) }
  }
  const photo = async (w: number, h: number) =>
    `data:image/jpeg;base64,${(
      await sharp({ create: { width: w, height: h, channels: 3, background: '#2a7' } })
        .jpeg()
        .toBuffer()
    ).toString('base64')}`

  it('kartu ayat: PNG 1080×1920, boleh dicache singkat; kutipan panjang, tanpa sumber, dan dengan foto', async () => {
    const plain = verseCard(v)
    expect(plain.headers.get('content-type')).toBe('image/png')
    expect(plain.headers.get('cache-control')).toContain('s-maxage=300')
    const a = await size(plain)
    expect([a.w, a.h]).toEqual([1080, 1920])
    for (const q of ['x'.repeat(150), 'y'.repeat(300)]) {
      const r = await size(verseCard({ ...v, quote: q, attribution: '' }))
      expect([r.w, r.h]).toEqual([1080, 1920])
    }
    const withPhoto = await size(verseCard(v, await photo(1080, 1920)))
    expect([withPhoto.w, withPhoto.h]).toEqual([1080, 1920])
    expect(withPhoto.bytes.length).not.toBe(a.bytes.length)
  })
  it('kartu OG dengan foto latar tetap 1200×630 dan berbeda dari yang polos', async () => {
    const plain = await size(ogCard('Judul', 'Gereja', 'Ayat'))
    const withPhoto = await size(ogCard('Judul', 'Gereja', 'Ayat', await photo(1200, 630)))
    expect([withPhoto.w, withPhoto.h]).toEqual([OG_SIZE.width, OG_SIZE.height])
    expect(withPhoto.bytes.length).not.toBe(plain.bytes.length)
  })
})
