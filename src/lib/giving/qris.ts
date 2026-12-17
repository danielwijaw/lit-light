import qrcode from 'qrcode-generator'

export type Qris = { payload: string; merchant: string; city: string; nmid: string }
export type QrisResult = { ok: true; qris: Qris } | { ok: false; reason: QrisError }
export type QrisError = 'format' | 'crc' | 'bukan_qris' | 'dinamis' | 'negara'

/** CRC16/CCITT-FALSE (poly 0x1021, init 0xFFFF) sesuai EMVCo QR. */
export function crc16(s: string): string {
  let crc = 0xffff
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

/** Pecah TLV EMV (id 2 digit, panjang 2 digit). Gagal → null. */
function tlv(s: string): Map<string, string> | null {
  const m = new Map<string, string>()
  let i = 0
  while (i < s.length) {
    if (i + 4 > s.length) return null
    const id = s.slice(i, i + 2)
    const len = s.slice(i + 2, i + 4)
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(len)) return null
    const end = i + 4 + Number(len)
    if (end > s.length) return null
    if (m.has(id)) return null
    m.set(id, s.slice(i + 4, end))
    i = end
  }
  return m
}

/**
 * Baca teks isi QRIS statis (yang dibaca pemindai dari gambar QRIS merchant). Server memeriksa CRC, bentuk, negara,
 * dan menolak QR dinamis/bernominal, lalu mengambil nama merchant dan NMID agar penyetuju bisa memastikan penerimanya.
 * Tidak ada gambar yang diunggah atau diterima dari jaringan.
 */
export function parseQris(raw: string): QrisResult {
  const payload = raw.trim()
  if (payload.length < 40 || payload.length > 600 || !/^[\x20-\x7e]+$/.test(payload))
    return { ok: false, reason: 'format' }
  const m = tlv(payload)
  if (
    !m ||
    m.get('00') !== '01' ||
    !payload.slice(-8).startsWith('6304') ||
    m.get('63')?.length !== 4
  )
    return { ok: false, reason: 'format' }
  if (crc16(payload.slice(0, -4)) !== m.get('63')!.toUpperCase())
    return { ok: false, reason: 'crc' }
  if (m.get('58') !== 'ID') return { ok: false, reason: 'negara' }
  if (m.get('01') !== '11' || m.has('54')) return { ok: false, reason: 'dinamis' }

  let nmid: string | null = null
  for (let t = 26; t <= 51; t++) {
    const sub = tlv(m.get(String(t)) ?? '')
    if (sub && /qris/i.test(sub.get('00') ?? '')) {
      nmid = sub.get('02') ?? sub.get('01') ?? ''
      break
    }
  }
  const merchant = (m.get('59') ?? '').trim()
  if (nmid === null || !merchant) return { ok: false, reason: 'bukan_qris' }
  return { ok: true, qris: { payload, merchant, city: (m.get('60') ?? '').trim(), nmid } }
}

/** Gambar QR (data URI) dibuat di server dari teks QRIS yang sudah disetujui; tak ada pustaka atau jaringan di browser. */
export function qrDataUrl(payload: string): string {
  const qr = qrcode(0, 'M')
  qr.addData(payload, 'Byte')
  qr.make()
  return qr.createDataURL(6, 4)
}
