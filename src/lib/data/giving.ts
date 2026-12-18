import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import type { Qris } from '@/lib/giving/qris'
import type { ChannelInput, SummaryPhoto, SummaryTotals, Visibility } from '@/lib/giving/schema'

export type Channel = ChannelInput & { id: string; updatedAt: string }
export type Summary = {
  period: string
  totals: SummaryTotals
  stories: string[]
  photo: SummaryPhoto | null
  publishedAt: string
}
export type Proposal = {
  id: string
  action: 'add' | 'replace' | 'remove'
  channelId: string | null
  bank: string
  number: string
  holder: string
  note: string
  proposedBy: string
  proposedAt: string
  /** Rekening yang akan diganti/dihapus, untuk perbandingan oleh penyetuju. */
  current: ChannelInput | null
}

// Mode mock: di memori per cabang.
type MockChannel = Channel & { branchId: string }
type MockProposal = Omit<Proposal, 'current'> & {
  branchId: string
  status: 'menunggu' | 'disetujui' | 'ditolak'
}
const channels: MockChannel[] = []
const proposals: MockProposal[] = []
const summaries: (Summary & { branchId: string })[] = []
const visibility = new Map<string, Visibility>()
type MockQrisProposal = QrisProposal & {
  branchId: string
  status: 'menunggu' | 'disetujui' | 'ditolak'
}
const qrisByBranch = new Map<string, Qris & { updatedAt: string }>()
const qrisProposals: MockQrisProposal[] = []

/** Hanya untuk tes. */
export function resetMockGiving() {
  channels.length = 0
  proposals.length = 0
  summaries.length = 0
  visibility.clear()
  qrisByBranch.clear()
  qrisProposals.length = 0
}

const isMock = () => getEnv().USE_MOCK_DATA
const iso = (v: unknown) => new Date(v as string | Date).toISOString()
const toChannel = (x: Record<string, unknown>): Channel => ({
  id: String(x.id),
  bank: String(x.bank),
  number: String(x.number),
  holder: String(x.holder),
  note: String(x.note),
  updatedAt: iso(x.updated_at),
})
const plain = (c: MockChannel): Channel => ({
  id: c.id,
  bank: c.bank,
  number: c.number,
  holder: c.holder,
  note: c.note,
  updatedAt: c.updatedAt,
})

export async function getVisibility(branchId: string): Promise<Visibility> {
  if (isMock()) return visibility.get(branchId) ?? 'publik'
  const r = await getPool().query('SELECT visibility FROM giving_settings WHERE branch_id = $1', [
    branchId,
  ])
  return r.rows[0] ? (String(r.rows[0].visibility) as Visibility) : 'publik'
}

export async function setVisibility(branchId: string, v: Visibility): Promise<void> {
  if (isMock()) {
    visibility.set(branchId, v)
    return
  }
  await getPool().query(
    `INSERT INTO giving_settings (branch_id, visibility) VALUES ($1, $2)
     ON CONFLICT (branch_id) DO UPDATE SET visibility = EXCLUDED.visibility, updated_at = now()`,
    [branchId, v],
  )
}

export async function listChannels(branchId: string): Promise<Channel[]> {
  if (isMock())
    return channels
      .filter((c) => c.branchId === branchId)
      .map(plain)
      .sort((a, b) => a.bank.localeCompare(b.bank) || a.number.localeCompare(b.number))
  const r = await getPool().query(
    'SELECT id, bank, number, holder, note, updated_at FROM giving_channels WHERE branch_id = $1 ORDER BY lower(bank), number, id',
    [branchId],
  )
  return r.rows.map(toChannel)
}

/** Ajukan perubahan rekening. Belum berlaku sampai admin lain menyetujui. */
export async function createProposal(
  branchId: string,
  p: { action: 'add' | 'replace' | 'remove'; channelId: string | null; input: ChannelInput | null },
  userId: string,
): Promise<'ok' | 'not_found'> {
  if (p.action !== 'add') {
    if (!p.channelId || !(await listChannels(branchId)).some((c) => c.id === p.channelId))
      return 'not_found'
  }
  const i = p.input ?? { bank: '', number: '', holder: '', note: '' }
  if (isMock()) {
    proposals.push({
      id: randomUUID(),
      branchId,
      action: p.action,
      channelId: p.channelId,
      bank: i.bank,
      number: i.number,
      holder: i.holder,
      note: i.note,
      proposedBy: userId,
      proposedAt: new Date().toISOString(),
      status: 'menunggu',
    })
    return 'ok'
  }
  await getPool().query(
    `INSERT INTO giving_proposals (branch_id, action, channel_id, bank, number, holder, note, proposed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [branchId, p.action, p.channelId, i.bank, i.number, i.holder, i.note, userId],
  )
  return 'ok'
}

export async function listPending(branchId: string): Promise<Proposal[]> {
  const chans = await listChannels(branchId)
  const cur = (id: string | null) => {
    const c = chans.find((x) => x.id === id)
    return c ? { bank: c.bank, number: c.number, holder: c.holder, note: c.note } : null
  }
  if (isMock())
    return proposals
      .filter((p) => p.branchId === branchId && p.status === 'menunggu')
      .map((p) => ({
        id: p.id,
        action: p.action,
        channelId: p.channelId,
        bank: p.bank,
        number: p.number,
        holder: p.holder,
        note: p.note,
        proposedBy: p.proposedBy,
        proposedAt: p.proposedAt,
        current: cur(p.channelId),
      }))
      .sort((a, b) => a.proposedAt.localeCompare(b.proposedAt))
  const r = await getPool().query(
    `SELECT id, action, channel_id, bank, number, holder, note, proposed_by, proposed_at FROM giving_proposals
      WHERE branch_id = $1 AND status = 'menunggu' ORDER BY proposed_at, id`,
    [branchId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    action: String(x.action) as Proposal['action'],
    channelId: x.channel_id ? String(x.channel_id) : null,
    bank: String(x.bank),
    number: String(x.number),
    holder: String(x.holder),
    note: String(x.note),
    proposedBy: String(x.proposed_by),
    proposedAt: iso(x.proposed_at),
    current: cur(x.channel_id ? String(x.channel_id) : null),
  }))
}

export async function countPending(branchId: string): Promise<number> {
  if (isMock())
    return (
      proposals.filter((p) => p.branchId === branchId && p.status === 'menunggu').length +
      qrisProposals.filter((p) => p.branchId === branchId && p.status === 'menunggu').length
    )
  const r = await getPool().query(
    `SELECT (SELECT count(*) FROM giving_proposals WHERE branch_id = $1 AND status = 'menunggu')::int
          + (SELECT count(*) FROM giving_qris_proposals WHERE branch_id = $1 AND status = 'menunggu')::int AS n`,
    [branchId],
  )
  return Number(r.rows[0].n)
}

export type DecideResult = 'ok' | 'not_found' | 'self'

/** Setujui/tolak. Penyetuju tidak boleh pengaju (maker-checker); setuju menerapkan perubahannya secara atomik. */
export async function decideProposal(
  branchId: string,
  id: string,
  decision: 'setuju' | 'tolak',
  userId: string,
): Promise<DecideResult> {
  const p = (await listPending(branchId)).find((x) => x.id === id)
  if (!p) return 'not_found'
  if (p.proposedBy === userId) return 'self'
  if (isMock()) {
    const m = proposals.find((x) => x.id === id)!
    m.status = decision === 'setuju' ? 'disetujui' : 'ditolak'
    if (decision === 'setuju') {
      const now = new Date().toISOString()
      if (p.action === 'add')
        channels.push({
          id: randomUUID(),
          branchId,
          bank: p.bank,
          number: p.number,
          holder: p.holder,
          note: p.note,
          updatedAt: now,
        })
      else if (p.action === 'replace') {
        const c = channels.find((x) => x.id === p.channelId && x.branchId === branchId)
        if (c)
          Object.assign(c, {
            bank: p.bank,
            number: p.number,
            holder: p.holder,
            note: p.note,
            updatedAt: now,
          })
      } else {
        const i = channels.findIndex((x) => x.id === p.channelId && x.branchId === branchId)
        if (i >= 0) channels.splice(i, 1)
      }
    }
    return 'ok'
  }
  if (decision === 'tolak') {
    await getPool().query(
      `UPDATE giving_proposals SET status = 'ditolak', decided_by = $3, decided_at = now()
        WHERE id = $1 AND branch_id = $2 AND status = 'menunggu'`,
      [id, branchId, userId],
    )
    return 'ok'
  }
  const r = await getPool().query(
    `WITH p AS (
       UPDATE giving_proposals SET status = 'disetujui', decided_by = $3, decided_at = now()
        WHERE id = $1 AND branch_id = $2 AND status = 'menunggu' AND proposed_by <> $3 RETURNING *
     ), ins AS (
       INSERT INTO giving_channels (branch_id, bank, number, holder, note)
       SELECT branch_id, bank, number, holder, note FROM p WHERE action = 'add' RETURNING id
     ), upd AS (
       UPDATE giving_channels c SET bank = p.bank, number = p.number, holder = p.holder, note = p.note, updated_at = now()
         FROM p WHERE p.action = 'replace' AND c.id = p.channel_id AND c.branch_id = p.branch_id RETURNING c.id
     ), del AS (
       DELETE FROM giving_channels c USING p WHERE p.action = 'remove' AND c.id = p.channel_id AND c.branch_id = p.branch_id RETURNING c.id
     )
     SELECT id FROM p`,
    [id, branchId, userId],
  )
  return r.rows.length > 0 ? 'ok' : 'not_found'
}

/** Terakhir kali rekening diubah (untuk "terakhir diubah" di halaman publik). */
export async function lastChannelChange(branchId: string): Promise<string | null> {
  const all = await listChannels(branchId)
  return (
    all
      .map((c) => c.updatedAt)
      .sort()
      .at(-1) ?? null
  )
}

export async function publishSummary(
  branchId: string,
  period: string,
  totals: SummaryTotals,
  stories: string[],
  userId: string,
  photo: SummaryPhoto | null = null,
): Promise<void> {
  if (isMock()) {
    const i = summaries.findIndex((s) => s.branchId === branchId && s.period === period)
    if (i >= 0) summaries.splice(i, 1)
    summaries.push({
      branchId,
      period,
      totals,
      stories,
      photo,
      publishedAt: new Date().toISOString(),
    })
    return
  }
  await getPool().query(
    `INSERT INTO finance_public_summaries (branch_id, period, totals, stories, photo, published_by)
     VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6)
     ON CONFLICT (branch_id, period) DO UPDATE SET totals = EXCLUDED.totals, stories = EXCLUDED.stories,
       photo = EXCLUDED.photo, published_by = EXCLUDED.published_by, published_at = now()`,
    [
      branchId,
      period,
      JSON.stringify(totals),
      JSON.stringify(stories),
      photo ? JSON.stringify(photo) : null,
      userId,
    ],
  )
}

export async function unpublishSummary(branchId: string, period: string): Promise<boolean> {
  if (isMock()) {
    const i = summaries.findIndex((s) => s.branchId === branchId && s.period === period)
    if (i < 0) return false
    summaries.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM finance_public_summaries WHERE branch_id = $1 AND period = $2 RETURNING period',
    [branchId, period],
  )
  return r.rows.length > 0
}

/** Ringkasan yang diterbitkan, bulan terbaru dulu. */
export async function listSummaries(branchId: string, limit = 12): Promise<Summary[]> {
  if (isMock())
    return summaries
      .filter((s) => s.branchId === branchId)
      .map((s) => ({
        period: s.period,
        totals: s.totals,
        stories: s.stories,
        photo: s.photo,
        publishedAt: s.publishedAt,
      }))
      .sort((a, b) => b.period.localeCompare(a.period))
      .slice(0, limit)
  const r = await getPool().query(
    `SELECT period, totals, stories, photo, published_at FROM finance_public_summaries
      WHERE branch_id = $1 ORDER BY period DESC LIMIT $2`,
    [branchId, limit],
  )
  return r.rows.map((x) => ({
    period: String(x.period),
    totals: x.totals as SummaryTotals,
    stories: x.stories as string[],
    photo: (x.photo as SummaryPhoto | null) ?? null,
    publishedAt: iso(x.published_at),
  }))
}

// ---- QRIS (satu per cabang, maker-checker) ----

export type QrisProposal = {
  id: string
  action: 'set' | 'remove'
  qris: Qris | null
  proposedBy: string
  proposedAt: string
}

export async function getQris(branchId: string): Promise<(Qris & { updatedAt: string }) | null> {
  if (isMock()) return qrisByBranch.get(branchId) ?? null
  const r = await getPool().query(
    'SELECT payload, merchant, city, nmid, updated_at FROM giving_qris WHERE branch_id = $1',
    [branchId],
  )
  const x = r.rows[0]
  return x
    ? {
        payload: String(x.payload),
        merchant: String(x.merchant),
        city: String(x.city),
        nmid: String(x.nmid),
        updatedAt: iso(x.updated_at),
      }
    : null
}

export async function proposeQris(
  branchId: string,
  qris: Qris | null,
  userId: string,
): Promise<'ok' | 'no_qris'> {
  if (!qris && !(await getQris(branchId))) return 'no_qris'
  const action = qris ? 'set' : 'remove'
  if (isMock()) {
    qrisProposals.push({
      id: randomUUID(),
      branchId,
      action,
      qris,
      proposedBy: userId,
      proposedAt: new Date().toISOString(),
      status: 'menunggu',
    })
    return 'ok'
  }
  await getPool().query(
    `INSERT INTO giving_qris_proposals (branch_id, action, payload, merchant, city, nmid, proposed_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      branchId,
      action,
      qris?.payload ?? '',
      qris?.merchant ?? '',
      qris?.city ?? '',
      qris?.nmid ?? '',
      userId,
    ],
  )
  return 'ok'
}

export async function listPendingQris(branchId: string): Promise<QrisProposal[]> {
  if (isMock())
    return qrisProposals
      .filter((p) => p.branchId === branchId && p.status === 'menunggu')
      .map(({ id, action, qris, proposedBy, proposedAt }) => ({
        id,
        action,
        qris,
        proposedBy,
        proposedAt,
      }))
  const r = await getPool().query(
    `SELECT id, action, payload, merchant, city, nmid, proposed_by, proposed_at FROM giving_qris_proposals
      WHERE branch_id = $1 AND status = 'menunggu' ORDER BY proposed_at, id`,
    [branchId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    action: String(x.action) as 'set' | 'remove',
    qris:
      x.action === 'set'
        ? {
            payload: String(x.payload),
            merchant: String(x.merchant),
            city: String(x.city),
            nmid: String(x.nmid),
          }
        : null,
    proposedBy: String(x.proposed_by),
    proposedAt: iso(x.proposed_at),
  }))
}

/** Setujui/tolak usulan QRIS; penyetuju ≠ pengaju, penerapan atomik di SQL. */
export async function decideQris(
  branchId: string,
  id: string,
  decision: 'setuju' | 'tolak',
  userId: string,
): Promise<DecideResult> {
  const p = (await listPendingQris(branchId)).find((x) => x.id === id)
  if (!p) return 'not_found'
  if (p.proposedBy === userId) return 'self'
  if (isMock()) {
    const m = qrisProposals.find((x) => x.id === id)!
    m.status = decision === 'setuju' ? 'disetujui' : 'ditolak'
    if (decision === 'setuju') {
      if (p.qris) qrisByBranch.set(branchId, { ...p.qris, updatedAt: new Date().toISOString() })
      else qrisByBranch.delete(branchId)
    }
    return 'ok'
  }
  if (decision === 'tolak') {
    await getPool().query(
      `UPDATE giving_qris_proposals SET status = 'ditolak', decided_by = $3, decided_at = now()
        WHERE id = $1 AND branch_id = $2 AND status = 'menunggu'`,
      [id, branchId, userId],
    )
    return 'ok'
  }
  const r = await getPool().query(
    `WITH p AS (
       UPDATE giving_qris_proposals SET status = 'disetujui', decided_by = $3, decided_at = now()
        WHERE id = $1 AND branch_id = $2 AND status = 'menunggu' AND proposed_by <> $3 RETURNING *
     ), up AS (
       INSERT INTO giving_qris (branch_id, payload, merchant, city, nmid)
       SELECT branch_id, payload, merchant, city, nmid FROM p WHERE action = 'set'
       ON CONFLICT (branch_id) DO UPDATE SET payload = EXCLUDED.payload, merchant = EXCLUDED.merchant,
         city = EXCLUDED.city, nmid = EXCLUDED.nmid, updated_at = now() RETURNING branch_id
     ), del AS (
       DELETE FROM giving_qris g USING p WHERE p.action = 'remove' AND g.branch_id = p.branch_id RETURNING g.branch_id
     )
     SELECT id FROM p`,
    [id, branchId, userId],
  )
  return r.rows.length > 0 ? 'ok' : 'not_found'
}
