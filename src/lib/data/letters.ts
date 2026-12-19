import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { BUILTIN_FORMATS, getBuiltin, type LetterFormat } from '@/lib/letters/builtin'
import type { LetterKind, TemplateInput } from '@/lib/letters/schema'

// Mode mock: di memori (hilang saat server restart). Format hanya teks, tanpa data jemaat.
const mock = new Map<string, TemplateInput & { id: string }>()

/** Hanya untuk tes. */
export function resetMockLetters() {
  mock.clear()
}

const fromRow = (x: Record<string, unknown>): LetterFormat => ({
  id: String(x.id),
  kind: x.kind as LetterKind,
  name: String(x.name),
  title: String(x.title),
  body: String(x.body),
  paper: x.paper as LetterFormat['paper'],
  showLogo: Boolean(x.show_logo),
  signerTitle: String(x.signer_title),
  builtin: false,
})

/** Format yang dibuat pengurus (tanpa bawaan). */
export async function listStoredFormats(): Promise<LetterFormat[]> {
  if (getEnv().USE_MOCK_DATA)
    return [...mock.values()].map((t) => ({ ...t, builtin: false }) satisfies LetterFormat)
  const r = await getPool().query(
    `SELECT id, kind, name, title, body, paper, show_logo, signer_title
       FROM letter_templates ORDER BY lower(name)`,
  )
  return r.rows.map(fromRow)
}

/** Bawaan lebih dulu, lalu buatan gereja. `kind` menyaring satu jenis surat. */
export async function listFormats(kind?: LetterKind): Promise<LetterFormat[]> {
  const all = [...BUILTIN_FORMATS, ...(await listStoredFormats())]
  return kind ? all.filter((f) => f.kind === kind) : all
}

export async function getStoredFormat(id: string): Promise<LetterFormat | null> {
  return (await listStoredFormats()).find((f) => f.id === id) ?? null
}

/** Format bawaan (id `bawaan-…`) atau buatan gereja (uuid). */
export async function getFormat(id: string): Promise<LetterFormat | null> {
  return getBuiltin(id) ?? (await getStoredFormat(id))
}

export type SaveResult = { ok: true; id: string } | { ok: false; reason: 'exists' | 'not_found' }

export async function createFormat(input: TemplateInput): Promise<SaveResult> {
  if (getEnv().USE_MOCK_DATA) {
    if ([...mock.values()].some((t) => t.name.toLowerCase() === input.name.toLowerCase()))
      return { ok: false, reason: 'exists' }
    const id = randomUUID()
    mock.set(id, { id, ...input })
    return { ok: true, id }
  }
  const r = await getPool().query(
    `INSERT INTO letter_templates (church_id, kind, name, title, body, paper, show_logo, signer_title)
     SELECT (SELECT id FROM churches ORDER BY created_at LIMIT 1), $1, $2, $3, $4, $5, $6, $7
     ON CONFLICT DO NOTHING RETURNING id`,
    [
      input.kind,
      input.name,
      input.title,
      input.body,
      input.paper,
      input.showLogo,
      input.signerTitle,
    ],
  )
  return r.rows[0] ? { ok: true, id: String(r.rows[0].id) } : { ok: false, reason: 'exists' }
}

export async function updateFormat(id: string, input: TemplateInput): Promise<SaveResult> {
  if (getEnv().USE_MOCK_DATA) {
    if (!mock.has(id)) return { ok: false, reason: 'not_found' }
    if (
      [...mock.values()].some(
        (t) => t.id !== id && t.name.toLowerCase() === input.name.toLowerCase(),
      )
    )
      return { ok: false, reason: 'exists' }
    mock.set(id, { id, ...input })
    return { ok: true, id }
  }
  try {
    const r = await getPool().query(
      `UPDATE letter_templates SET kind = $2, name = $3, title = $4, body = $5, paper = $6,
         show_logo = $7, signer_title = $8, updated_at = now()
       WHERE id = $1 RETURNING id`,
      [
        id,
        input.kind,
        input.name,
        input.title,
        input.body,
        input.paper,
        input.showLogo,
        input.signerTitle,
      ],
    )
    return r.rows[0] ? { ok: true, id } : { ok: false, reason: 'not_found' }
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return { ok: false, reason: 'exists' }
    throw e
  }
}

export async function deleteFormat(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) return mock.delete(id)
  const r = await getPool().query('DELETE FROM letter_templates WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}
