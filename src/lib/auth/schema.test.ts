import { readFileSync } from 'node:fs'
import path from 'node:path'
import { getAuthTables } from 'better-auth/db'
import { describe, expect, it, vi } from 'vitest'

// Menjaga migrasi SQL tetap sinkron dengan skema Better Auth (versi/plugin berubah → tes ini gagal).
vi.mock('@/lib/db/client', () => ({ getPool: () => ({}) }))

function columnsOf(sql: string): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>()
  for (const m of sql.matchAll(/CREATE TABLE "([^"]+)" \(([\s\S]*?)\n\);/g)) {
    const cols = new Set<string>()
    for (const line of m[2].split('\n')) {
      const c = line.trim().match(/^"([^"]+)"\s/)
      if (c) cols.add(c[1])
    }
    tables.set(m[1], cols)
  }
  return tables
}

describe('migrasi auth vs skema Better Auth', () => {
  it('memuat setiap tabel dan kolom yang dibutuhkan, tanpa kolom asing', async () => {
    const { authOptions } = await import('./auth')
    const options = authOptions({
      USE_MOCK_DATA: false,
      DATABASE_URL: 'postgresql://u:p@h/db',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    })
    const sql = readFileSync(path.resolve('db/migrations/001_auth.sql'), 'utf8')
    const actual = columnsOf(sql)
    // Kolom tambahan (plugin username, additionalFields) datang lewat ALTER TABLE di migrasi berikutnya.
    for (const file of ['033_staff_accounts.sql']) {
      const later = readFileSync(path.resolve('db/migrations', file), 'utf8')
      for (const m of later.matchAll(/ALTER TABLE "([^"]+)" ADD COLUMN "([^"]+)"/g)) {
        actual.get(m[1])?.add(m[2])
      }
    }
    const expected = getAuthTables(options)

    expect([...actual.keys()].sort()).toEqual(
      Object.values(expected)
        .map((t) => t.modelName)
        .sort(),
    )
    for (const table of Object.values(expected)) {
      const want = new Set([
        'id',
        ...Object.entries(table.fields).map(([key, f]) => f.fieldName ?? key),
      ])
      expect(actual.get(table.modelName), table.modelName).toEqual(want)
    }
  })
})
