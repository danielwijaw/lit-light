import { describe, expect, it } from 'vitest'
import { channelFromForm, publishInputSchema } from './schema'

const fd = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

describe('rekening', () => {
  it('nomor hanya angka; spasi/strip dibuang; teks dipangkas', () => {
    const r = channelFromForm(
      fd({ bank: ' BCA ', number: '123-456 7890', holder: ' GKI Contoh ', note: '' }),
    )
    expect(r).toMatchObject({
      success: true,
      data: { bank: 'BCA', number: '1234567890', holder: 'GKI Contoh' },
    })
  })
  it.each([
    ['abc12345', 'huruf'],
    ['1234', 'terlalu pendek'],
    ['1'.repeat(26), 'terlalu panjang'],
  ])('menolak nomor %s (%s)', (number) => {
    expect(channelFromForm(fd({ bank: 'BCA', number, holder: 'X', note: '' })).success).toBe(false)
  })
  it('bank/pemilik wajib; catatan ≤120; field hilang ditolak', () => {
    expect(channelFromForm(fd({ bank: '', number: '12345', holder: 'X', note: '' })).success).toBe(
      false,
    )
    expect(channelFromForm(fd({ bank: 'B', number: '12345', holder: '', note: '' })).success).toBe(
      false,
    )
    expect(
      channelFromForm(fd({ bank: 'B', number: '12345', holder: 'X', note: 'a'.repeat(121) }))
        .success,
    ).toBe(false)
    expect(channelFromForm(new FormData()).success).toBe(false)
  })
})

describe('terbit ringkasan', () => {
  it('cerita dipecah per baris, kosong dibuang, maksimal 3 baris @ 280', () => {
    expect(publishInputSchema.parse({ month: '2027-01', stories: ' a \n\n b ' }).stories).toEqual([
      'a',
      'b',
    ])
    expect(publishInputSchema.safeParse({ month: '2027-01', stories: 'a\nb\nc\nd' }).success).toBe(
      false,
    )
    expect(
      publishInputSchema.safeParse({ month: '2027-01', stories: 'x'.repeat(281) }).success,
    ).toBe(false)
    expect(publishInputSchema.safeParse({ month: '2027-13', stories: '' }).success).toBe(false)
    expect(publishInputSchema.parse({ month: '2027-01', stories: '' }).stories).toEqual([])
  })
})
