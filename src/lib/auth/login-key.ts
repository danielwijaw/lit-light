import { createHash } from 'node:crypto'

/** Kunci pembatasan masuk: hash pengenal (nama pengguna atau email, huruf kecil). Dipisah agar skrip server bisa memakainya. */
export const loginKeyHash = (identifier: string) =>
  createHash('sha256').update(identifier.trim().toLowerCase()).digest('hex')
