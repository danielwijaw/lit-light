import { describe, expect, it } from 'vitest'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'
import { seedDemo } from './seed'

function fakeDb() {
  const calls: { sql: string; params?: unknown[] }[] = []
  return {
    calls,
    db: {
      async query(sql: string, params?: unknown[]) {
        calls.push({ sql, params })
        return { rows: [] }
      },
    },
  }
}

describe('seedDemo', () => {
  it('mengisi gereja dan jadwal demo tanpa akun admin secara default', async () => {
    const { db, calls } = fakeDb()
    await seedDemo(db, { withAdmin: false })
    expect(calls.filter((c) => c.sql.includes('INSERT INTO service_times'))).toHaveLength(
      DEMO_CHURCH.serviceTimes.length,
    )
    expect(calls.some((c) => c.sql.includes('"user"'))).toBe(false)
    expect(calls.filter((c) => c.sql.includes('INSERT INTO branches'))).toHaveLength(2)
    expect(calls.some((c) => c.sql.includes('user_roles'))).toBe(false)
  })

  it('menambah akun admin demo (hash baru, bukan password polos) hanya bila diminta', async () => {
    const { db, calls } = fakeDb()
    await seedDemo(db, { withAdmin: true })
    const account = calls.find((c) => c.sql.includes('INSERT INTO "account"'))
    expect(calls.filter((c) => c.sql.includes('INSERT INTO "user"'))).toHaveLength(2)
    const roles = calls.filter((c) => c.sql.includes('INSERT INTO user_roles'))
    expect(roles.map((c) => c.params?.[1])).toEqual(['church_admin', 'secretary'])
    expect(roles[0].params?.[2]).toBeNull()
    const stored = String(account?.params?.[3])
    expect(stored).not.toContain('demo-lit-light-2026')
    expect(stored).toContain(':')
  })
})
