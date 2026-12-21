import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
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
    super('Penyimpanan berkas belum disiapkan (BLOB_READ_WRITE_TOKEN atau STORAGE_DIR).')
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

// Self-hosted: berkas di folder disk. Semua gambar dienkode ulang ke WebP (lib/media), jadi tipe selalu image/webp
// dan tak perlu menyimpan metadata. Kunci tak pernah dari pengguna, tetapi jalur tetap dijaga agar tak keluar folder.
export function diskStorage(dir: string): FileStorage {
  const root = path.resolve(dir)
  const resolve = (key: string) => {
    const full = path.resolve(root, key)
    if (!full.startsWith(root + path.sep)) throw new Error('Kunci berkas tidak valid.')
    return full
  }
  return {
    async put(key, bytes) {
      const full = resolve(key)
      await mkdir(path.dirname(full), { recursive: true })
      await writeFile(full, bytes, { flag: 'wx' })
    },
    async get(key) {
      try {
        return { bytes: new Uint8Array(await readFile(resolve(key))), mime: 'image/webp' }
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw e
      }
    },
    async remove(key) {
      await rm(resolve(key), { force: true })
    },
  }
}

export function getStorage(): FileStorage {
  const { BLOB_READ_WRITE_TOKEN: token, STORAGE_DIR, USE_MOCK_DATA } = getEnv()
  if (token) return blobStorage(token)
  if (STORAGE_DIR) return diskStorage(STORAGE_DIR)
  if (USE_MOCK_DATA) return memoryStorage
  throw new StorageNotConfiguredError()
}
