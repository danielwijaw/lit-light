import { verifyPassword } from 'better-auth/crypto'
import { describe, expect, it } from 'vitest'
import { DEMO_ADMIN, DEMO_BRANCHES, DEMO_CHURCH, DEMO_GRANTS, DEMO_SECRETARY } from './fixtures'

describe('fixtures demo', () => {
  it('hash password demo cocok dengan password-nya', async () => {
    expect(
      await verifyPassword({ hash: DEMO_ADMIN.passwordHash, password: DEMO_ADMIN.password }),
    ).toBe(true)
    expect(DEMO_ADMIN.password.length).toBeGreaterThanOrEqual(12)
  })

  it('jadwal demo valid: hari 0–6, jam HH:MM, tidak ada data pribadi', () => {
    for (const t of DEMO_CHURCH.serviceTimes) {
      expect(t.dayOfWeek).toBeGreaterThanOrEqual(0)
      expect(t.dayOfWeek).toBeLessThanOrEqual(6)
      expect(t.startTime).toMatch(/^\d{2}:\d{2}$/)
    }
    expect(DEMO_ADMIN.email.endsWith('.test')).toBe(true)
  })

  it('akun sekretaris bisa dipakai dan hanya memegang cabang yang ada', async () => {
    expect(
      await verifyPassword({
        hash: DEMO_SECRETARY.passwordHash,
        password: DEMO_SECRETARY.password,
      }),
    ).toBe(true)
    const ids = DEMO_BRANCHES.map((b) => b.id)
    const grant = DEMO_GRANTS[DEMO_SECRETARY.id][0]
    expect(grant.branchId && ids.includes(grant.branchId as never)).toBe(true)
    expect(DEMO_GRANTS[DEMO_ADMIN.id][0].branchId).toBeNull()
  })
})
