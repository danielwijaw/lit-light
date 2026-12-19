import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
  await seedDemo(db.pool, { withAdmin: false })
})
afterAll(() => db.close())
beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const input = {
  kind: 'nikah' as const,
  name: 'Nikah v3',
  title: 'Surat',
  body: '{{nama}} dan {{pasangan}}',
  paper: 'A5' as const,
  showLogo: false,
  signerTitle: 'Gembala',
}

describe('format surat di Postgres sungguhan', () => {
  it('buat, baca, ubah, nama kembar (tak peduli huruf besar) ditolak, hapus', async () => {
    const m = await import('./letters')
    const a = await m.createFormat(input)
    if (!a.ok) throw new Error('gagal')
    expect(await m.createFormat({ ...input, name: 'NIKAH V3' })).toEqual({
      ok: false,
      reason: 'exists',
    })
    expect(await m.getStoredFormat(a.id)).toMatchObject({
      kind: 'nikah',
      paper: 'A5',
      showLogo: false,
      signerTitle: 'Gembala',
      builtin: false,
    })
    expect((await m.listFormats('nikah')).map((f) => f.id)).toContain(a.id)

    const b = await m.createFormat({ ...input, name: 'Lain' })
    if (!b.ok) throw new Error('gagal')
    expect(await m.updateFormat(b.id, { ...input, name: 'nikah V3' })).toEqual({
      ok: false,
      reason: 'exists',
    })
    expect(await m.updateFormat(b.id, { ...input, name: 'Lain', title: 'Baru' })).toEqual({
      ok: true,
      id: b.id,
    })
    expect((await m.getFormat(b.id))?.title).toBe('Baru')
    expect(await m.updateFormat('00000000-0000-4000-8000-000000000000', input)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    expect(await m.deleteFormat(a.id)).toBe(true)
    expect(await m.deleteFormat(a.id)).toBe(false)
  })

  it('batas DB: penanda kertas dan jenis', async () => {
    await expect(
      db.pool.query(
        `INSERT INTO letter_templates (church_id, kind, name, title, body, paper)
         SELECT id, 'lain', 'x', 'x', 'x', 'A4' FROM churches LIMIT 1`,
      ),
    ).rejects.toThrow()
  })
})
