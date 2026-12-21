import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diskStorage } from './index'

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'll-storage-'))
})
afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(dir, { recursive: true, force: true })
})

describe('diskStorage', () => {
  it('menyimpan, membaca, dan menghapus berkas', async () => {
    const s = diskStorage(dir)
    await s.put('media/a.webp', new Uint8Array([1, 2, 3]), 'image/webp')
    expect(await s.get('media/a.webp')).toEqual({
      bytes: new Uint8Array([1, 2, 3]),
      mime: 'image/webp',
    })
    await s.remove('media/a.webp')
    expect(await s.get('media/a.webp')).toBeNull()
    await s.remove('media/a.webp') // tidak ada: tidak error
  })

  it('tidak menimpa berkas yang sudah ada', async () => {
    const s = diskStorage(dir)
    await s.put('media/a.webp', new Uint8Array([1]), 'image/webp')
    await expect(s.put('media/a.webp', new Uint8Array([2]), 'image/webp')).rejects.toThrow()
  })

  it('menolak kunci yang keluar dari folder', async () => {
    const s = diskStorage(dir)
    await expect(s.get('../luar.webp')).rejects.toThrow('Kunci berkas tidak valid')
    await expect(s.put('../../x', new Uint8Array(), 'image/webp')).rejects.toThrow()
  })

  it('meneruskan galat selain "tidak ada"', async () => {
    const s = diskStorage(dir)
    await s.put('media/a.webp', new Uint8Array([1]), 'image/webp')
    await expect(s.get('media')).rejects.toThrow() // folder, bukan berkas → EISDIR
  })
})

describe('getStorage', () => {
  it('memakai disk bila STORAGE_DIR diisi dan token Blob kosong', async () => {
    vi.resetModules()
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
    vi.stubEnv('USE_MOCK_DATA', 'false')
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@db/x')
    vi.stubEnv('STORAGE_DIR', dir)
    const { getStorage } = await import('./index')
    const s = getStorage()
    await s.put('media/b.webp', new Uint8Array([9]), 'image/webp')
    expect((await s.get('media/b.webp'))?.bytes).toEqual(new Uint8Array([9]))
  })
})
