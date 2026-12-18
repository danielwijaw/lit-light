import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ setChurchLogo: vi.fn(), uploadImage: vi.fn() }))
vi.mock('@/lib/data/church', () => ({ setChurchLogo: (...a: unknown[]) => h.setChurchLogo(...a) }))
vi.mock('./upload', async (orig) => ({
  ...(await orig<typeof import('./upload')>()),
  uploadImage: (...a: unknown[]) => h.uploadImage(...a),
}))

import { applyLogoForm } from './logo'

const fd = (o: Record<string, FormDataEntryValue>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
beforeEach(() => {
  h.setChurchLogo.mockReset()
  h.uploadImage.mockReset()
})

describe('applyLogoForm', () => {
  it('berkas baru diunggah sebagai logo dan dipasang', async () => {
    h.uploadImage.mockResolvedValue({ ok: true, id: 'm1', width: 1, height: 1 })
    const file = new File(['x'], 'logo.png')
    expect(await applyLogoForm(fd({ logo: file }), 'u1')).toBeNull()
    expect(h.uploadImage).toHaveBeenCalledWith(file, 'logo', 'u1')
    expect(h.setChurchLogo).toHaveBeenCalledWith('m1')
  })
  it('unggahan ditolak → kode galat, logo lama tetap', async () => {
    h.uploadImage.mockResolvedValue({ ok: false, error: 'format' })
    expect(await applyLogoForm(fd({ logo: new File(['x'], 'a.png') }), 'u1')).toBe('format')
    expect(h.setChurchLogo).not.toHaveBeenCalled()
  })
  it('"Pakai lambang pelita" melepas logo; tanpa pilihan apa pun → tidak berubah', async () => {
    expect(await applyLogoForm(fd({ logoRemove: 'on' }), 'u1')).toBeNull()
    expect(h.setChurchLogo).toHaveBeenCalledWith(null)
    h.setChurchLogo.mockClear()
    expect(await applyLogoForm(fd({ logo: new File([], 'kosong.png') }), 'u1')).toBeNull()
    expect(h.setChurchLogo).not.toHaveBeenCalled()
  })
})
