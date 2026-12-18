import { del, get, put } from '@vercel/blob'
import { getEnv } from '@/lib/env'

// Penyimpanan berkas (D-19): antarmuka kecil di depan Vercel Blob (akses private; berkas hanya dilayani lewat
// rute `/media/<id>` kita sendiri). Mode mock memakai memori. Tanpa token di produksi: unggah ditolak dengan jelas.
export type Stored = { bytes: Uint8Array; mime: string }
export type FileStorage = {
  put(key: string, bytes: Uint8Array, mime: string): Promise<void>
  get(key: string): Promise<Stored | null>
  remove(key: string): Promise<void>
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super('Penyimpanan berkas belum disiapkan (BLOB_READ_WRITE_TOKEN).')
  }
}

// Di globalThis: Server Action dan rute `/media` dibundel terpisah di Next, dan mode demo harus berbagi satu memori.
const g = globalThis as { __llMemoryFiles?: Map<string, Stored> }
const memory = (g.__llMemoryFiles ??= new Map<string, Stored>())

/** Hanya untuk tes. */
export function resetMemoryStorage() {
  memory.clear()
}

export const memoryStorage: FileStorage = {
  async put(key, bytes, mime) {
    memory.set(key, { bytes, mime })
  },
  async get(key) {
    return memory.get(key) ?? null
  },
  async remove(key) {
    memory.delete(key)
  },
}

function blobStorage(token: string): FileStorage {
  return {
    async put(key, bytes, mime) {
      await put(key, Buffer.from(bytes), {
        access: 'private',
        token,
        contentType: mime,
        addRandomSuffix: false,
        allowOverwrite: false,
      })
    },
    async get(key) {
      const r = await get(key, { access: 'private', token })
      if (!r || r.statusCode !== 200) return null
      return {
        bytes: new Uint8Array(await new Response(r.stream).arrayBuffer()),
        mime: r.blob.contentType,
      }
    },
    async remove(key) {
      await del(key, { token })
    },
  }
}

export function getStorage(): FileStorage {
  const { BLOB_READ_WRITE_TOKEN: token, USE_MOCK_DATA } = getEnv()
  if (token) return blobStorage(token)
  if (USE_MOCK_DATA) return memoryStorage
  throw new StorageNotConfiguredError()
}
