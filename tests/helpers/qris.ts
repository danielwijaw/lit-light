import { crc16 } from '@/lib/giving/qris'

const t = (id: string, v: string) => `${id}${String(v.length).padStart(2, '0')}${v}`

/** QRIS statis fiktif untuk tes (bukan merchant nyata). */
export function fakeQris(
  opts: {
    merchant?: string
    nmid?: string
    dynamic?: boolean
    country?: string
    amount?: string
    domain?: string
  } = {},
) {
  const body =
    t('00', '01') +
    t('01', opts.dynamic ? '12' : '11') +
    t('26', t('00', 'ID.CO.BANK.WWW') + t('01', '9360000000000000')) +
    t(
      '51',
      t('00', opts.domain ?? 'ID.CO.QRIS.WWW') +
        t('02', opts.nmid ?? 'ID1234567890123') +
        t('03', 'UMI'),
    ) +
    t('52', '8661') +
    t('53', '360') +
    (opts.amount ? t('54', opts.amount) : '') +
    t('58', opts.country ?? 'ID') +
    t('59', opts.merchant ?? 'GKI CONTOH') +
    t('60', 'JAKARTA') +
    '6304'
  return body + crc16(body)
}
