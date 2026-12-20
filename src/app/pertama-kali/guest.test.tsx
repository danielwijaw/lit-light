import { renderToStaticMarkup } from 'react-dom/server'
import { Suspense } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PertamaKali } from '@/components/PertamaKali'
import { DEFAULT_WELCOME } from '@/lib/guests/welcome'

const createGuest = vi.fn()
const getPrimaryBranchId = vi.fn()
vi.mock('@/lib/data/guests', () => ({ createGuest: (...a: unknown[]) => createGuest(...a) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: () => getPrimaryBranchId() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { submitGuestAction } from './actions'
import PertamaKaliPage from './page'

const fd = (o: Record<string, string | string[]>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x)
  return f
}
const valid = { nickname: 'Budi', wa: '08123456789', interests: ['komsel'], consent: 'on' }

beforeEach(() => {
  createGuest.mockReset().mockResolvedValue('ok')
  getPrimaryBranchId.mockReset().mockResolvedValue('b1')
})

describe('submitGuestAction', () => {
  it('menyimpan kartu valid; URL tidak memuat data pribadi', async () => {
    await expect(submitGuestAction(fd(valid))).rejects.toThrow(
      'REDIRECT:/pertama-kali?terima=1#kartu-tamu',
    )
    expect(createGuest).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ nickname: 'Budi', wa: '628123456789' }),
    )
  })
  it('honeypot terisi → tampak berhasil tetapi tidak disimpan', async () => {
    await expect(submitGuestAction(fd({ ...valid, website: 'http://spam.test' }))).rejects.toThrow(
      'terima=1',
    )
    expect(createGuest).not.toHaveBeenCalled()
  })
  it('tanpa persetujuan → galat isian', async () => {
    await expect(submitGuestAction(fd({ nickname: 'Budi' }))).rejects.toThrow('galat=isian')
    expect(createGuest).not.toHaveBeenCalled()
  })
  it('tanpa cabang → galat layanan', async () => {
    getPrimaryBranchId.mockResolvedValue(null)
    await expect(submitGuestAction(fd(valid))).rejects.toThrow('galat=layanan')
  })
  it('terlalu ramai → galat ramai', async () => {
    createGuest.mockResolvedValue('throttled')
    await expect(submitGuestAction(fd(valid))).rejects.toThrow('galat=ramai')
  })
})

describe('PertamaKali', () => {
  const props = {
    churchName: 'Gereja Contoh',
    welcome: DEFAULT_WELCOME,
    terima: false,
    action: () => {},
  }
  it('menampilkan jawaban, form, persetujuan, honeypot tersembunyi', () => {
    const html = renderToStaticMarkup(<PertamaKali {...props} />)
    expect(html).toContain('Senang sekali Bapak/Ibu mau datang')
    expect(html).toContain('Seperti apa ibadahnya?')
    expect(html).toContain('Sekitar 90 menit.')
    expect(html).toContain('Perlu memberi persembahan?')
    expect(html).toContain('name="nickname"')
    expect(html).toContain('Kelas anak')
    expect(html).not.toContain('name="companions"')
    expect(html).toContain('Dihapus otomatis bila tidak dipakai dalam 12 bulan')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('wa.me')
  })
  it('tombol WA penyambut hanya bila nomor diisi; baris kosong disembunyikan', () => {
    const html = renderToStaticMarkup(
      <PertamaKali
        {...props}
        greeterName="Kak Ester"
        welcome={{ ...DEFAULT_WELCOME, waContact: '628100000000', dress: '' }}
      />,
    )
    expect(html).toContain('https://wa.me/628100000000')
    expect(html).toContain('Kak Ester.')
    expect(html).toContain('Chat lewat WhatsApp')
    expect(html).not.toContain('Pakai baju apa?')
    expect(
      renderToStaticMarkup(
        <PertamaKali {...props} welcome={{ ...DEFAULT_WELCOME, waContact: '628100000000' }} />,
      ),
    ).not.toContain('Kak Ester')
  })
  it('foto sambutan tampil dengan deskripsi; tanpa foto tidak ada gambar', () => {
    const photo = {
      mediaId: '11111111-1111-4111-8111-111111111111',
      width: 800,
      height: 600,
      alt: 'Penyambut di pintu',
    }
    const html = renderToStaticMarkup(
      <PertamaKali {...props} welcome={{ ...DEFAULT_WELCOME, photo }} />,
    )
    expect(html).toContain('src="/media/11111111-1111-4111-8111-111111111111"')
    expect(html).toContain('alt="Penyambut di pintu"')
    expect(renderToStaticMarkup(<PertamaKali {...props} />)).not.toContain('<img')
  })
  it('sesudah kirim → ucapan terima kasih tanpa form; galat tampil', () => {
    expect(renderToStaticMarkup(<PertamaKali {...props} terima />)).not.toContain('<form')
    expect(renderToStaticMarkup(<PertamaKali {...props} galat="ramai" />)).toContain('Sedang ramai')
    expect(renderToStaticMarkup(<PertamaKali {...props} galat="x" />)).toContain(
      'Terjadi kesalahan',
    )
  })
})

describe('/pertama-kali', () => {
  it('dibungkus Suspense', () => {
    expect(PertamaKaliPage({ searchParams: Promise.resolve({}) }).type).toBe(Suspense)
  })
})
