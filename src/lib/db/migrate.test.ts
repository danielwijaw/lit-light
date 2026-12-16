import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runMigrations, type MigrationPool } from './migrate'

function fakePool(applied: string[] = [], failOn?: string) {
  const log: string[] = []
  let released = 0
  const client = {
    async query(sql: string) {
      log.push(sql)
      if (failOn && sql.includes(failOn)) throw new Error('boom')
      return { rows: [] }
    },
    release() {
      released++
    },
  }
  const pool: MigrationPool = {
    async query(sql: string) {
      log.push(sql)
      return { rows: sql.startsWith('SELECT') ? applied.map((name) => ({ name })) : [] }
    },
    async connect() {
      return client
    },
  }
  return { pool, log, released: () => released }
}

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'mig-'))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe('runMigrations', () => {
  it('menjalankan file bernomor secara berurutan dalam transaksi dan mengabaikan file lain', async () => {
    await writeFile(path.join(dir, '002_b.sql'), 'SELECT 2;')
    await writeFile(path.join(dir, '001_a.sql'), 'SELECT 1;')
    await writeFile(path.join(dir, 'catatan.txt'), 'abaikan')
    const { pool, log, released } = fakePool()

    const applied = await runMigrations(pool, dir)

    expect(applied).toEqual(['001_a.sql', '002_b.sql'])
    expect(log.indexOf('SELECT 1;')).toBeLessThan(log.indexOf('SELECT 2;'))
    expect(log.filter((l) => l === 'BEGIN')).toHaveLength(2)
    expect(log.filter((l) => l === 'COMMIT')).toHaveLength(2)
    expect(released()).toBe(2)
  })

  it('melewati migrasi yang sudah tercatat', async () => {
    await writeFile(path.join(dir, '001_a.sql'), 'SELECT 1;')
    const { pool, log } = fakePool(['001_a.sql'])
    expect(await runMigrations(pool, dir)).toEqual([])
    expect(log).not.toContain('BEGIN')
  })

  it('rollback dan berhenti saat satu migrasi gagal', async () => {
    await writeFile(path.join(dir, '001_a.sql'), 'BAD SQL;')
    await writeFile(path.join(dir, '002_b.sql'), 'SELECT 2;')
    const { pool, log, released } = fakePool([], 'BAD')

    await expect(runMigrations(pool, dir)).rejects.toThrow('Migrasi 001_a.sql gagal: boom')
    expect(log).toContain('ROLLBACK')
    expect(log).not.toContain('SELECT 2;')
    expect(released()).toBe(1)
  })

  it('melaporkan error non-Error apa adanya', async () => {
    await writeFile(path.join(dir, '001_a.sql'), 'X;')
    const { pool } = fakePool()
    const original = pool.connect
    pool.connect = async () => {
      const client = await original()
      return {
        ...client,
        async query(sql: string) {
          if (sql === 'X;') throw 'teks'
          return { rows: [] }
        },
      }
    }
    await expect(runMigrations(pool, dir)).rejects.toThrow('Migrasi 001_a.sql gagal: teks')
  })
})
