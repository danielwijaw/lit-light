import { describe, expect, it } from 'vitest'
import { csvCell, monthReport, toCsv } from './report'
import {
  amountSchema,
  monthLabel,
  monthOf,
  openingSchema,
  rupiah,
  shiftMonth,
  transactionFromForm,
} from './schema'

describe('nominal', () => {
  it('menerima angka bulat dengan titik/Rp; menolak nol, desimal, negatif, kepanjangan, huruf', () => {
    expect(amountSchema.parse('1.500.000')).toBe(1_500_000)
    expect(amountSchema.parse('Rp 25000')).toBe(25_000)
    expect(amountSchema.parse(' rp. 7.500 ')).toBe(7_500)
    for (const bad of ['0', '-5', '1,5', 'abc', '', '1000000000000', '100000000001'])
      expect(amountSchema.safeParse(bad).success, bad).toBe(false)
  })
  it('saldo awal boleh nol atau minus', () => {
    expect(openingSchema.parse({ balance: '0', month: '2027-01' }).balance).toBe(0)
    expect(openingSchema.parse({ balance: '-2.500.000', month: '2027-01' }).balance).toBe(
      -2_500_000,
    )
    expect(openingSchema.parse({ balance: '-Rp 1.000', month: '2027-01' }).balance).toBe(-1000)
    expect(openingSchema.safeParse({ balance: 'x', month: '2027-01' }).success).toBe(false)
    expect(openingSchema.safeParse({ balance: '1', month: '2027-13' }).success).toBe(false)
  })
  it('form transaksi lengkap atau ditolak', () => {
    const fd = new FormData()
    fd.set('categoryId', '11111111-1111-4111-8111-111111111111')
    fd.set('occurredOn', '2027-01-10')
    fd.set('amount', '1.000')
    fd.set('note', ' kolekte ')
    expect(transactionFromForm(fd)).toMatchObject({
      success: true,
      data: { amount: 1000, note: 'kolekte' },
    })
    fd.set('occurredOn', '2027-02-30')
    expect(transactionFromForm(fd).success).toBe(false)
  })
  it('format rupiah, bulan', () => {
    expect(rupiah(1_500_000)).toBe('Rp 1.500.000')
    expect(rupiah(-2000)).toBe('-Rp 2.000')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(monthOf('2027-03-09')).toBe('2027-03')
    expect(monthLabel('2027-03')).toBe('Maret 2027')
  })
})

describe('laporan bulanan', () => {
  const cats = [
    { id: 'a', name: 'Persembahan', kind: 'masuk' as const },
    { id: 'b', name: 'Listrik', kind: 'keluar' as const },
    { id: 'c', name: 'Gaji', kind: 'keluar' as const },
    { id: 'd', name: 'Kosong', kind: 'masuk' as const },
  ]
  const t = (categoryId: string, amount: number) => ({
    id: `${categoryId}${amount}`,
    categoryId,
    occurredOn: '2027-01-05',
    amount,
    note: '',
  })
  it('saldo awal = awal + bersih sebelumnya; akhir = awal + masuk − keluar; kategori urut terbesar, tanpa yang kosong', () => {
    const r = monthReport(
      1000,
      500,
      [t('a', 300), t('a', 200), t('b', 100), t('c', 400), t('x', 999)],
      cats,
    )
    expect(r).toMatchObject({ opening: 1500, masuk: 500, keluar: 500, closing: 1500 })
    expect(r.byCategory.masuk).toEqual([{ categoryId: 'a', name: 'Persembahan', total: 500 }])
    expect(r.byCategory.keluar.map((c) => c.name)).toEqual(['Gaji', 'Listrik'])
  })
  it('bulan kosong: saldo tetap', () => {
    expect(monthReport(0, -50, [], cats)).toMatchObject({
      opening: -50,
      closing: -50,
      masuk: 0,
      keluar: 0,
    })
  })
})

describe('CSV', () => {
  it('menetralkan rumus, mengutip koma/kutip/baris baru, angka apa adanya', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('-1')).toBe("'-1")
    expect(csvCell('@a')).toBe("'@a")
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('baris\nbaru')).toBe('"baris\nbaru"')
    expect(csvCell(-5)).toBe('-5')
    expect(toCsv([['a', 1], []])).toBe('a,1\r\n\r\n')
  })
})

describe('rupiahRingkas', () => {
  it('ringkas per skala', async () => {
    const { rupiahRingkas } = await import('./schema')
    expect(rupiahRingkas(48_600_000)).toBe('Rp48,6 jt')
    expect(rupiahRingkas(1_200_000_000)).toBe('Rp1,2 mi')
    expect(rupiahRingkas(500_000)).toBe('Rp500 rb')
    expect(rupiahRingkas(900)).toBe('Rp 900')
    expect(rupiahRingkas(-2_000_000)).toBe('-Rp2 jt')
  })
})
