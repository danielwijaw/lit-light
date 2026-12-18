import { randomUUID } from 'node:crypto'
import type { BlockDef, Block } from './types'
import * as contact from './contact/schema'
import * as faq from './faq/schema'
import * as guestCard from './guest-card/schema'
import * as person from './person/schema'
import * as photo from './photo/schema'
import * as quote from './quote/schema'
import * as text from './text/schema'
import * as whatsapp from './whatsapp/schema'
import * as youtube from './youtube/schema'
import { Render as ContactRender } from './contact/Render'
import { Editor as ContactEditor } from './contact/Editor'
import { Render as FaqRender } from './faq/Render'
import { Editor as FaqEditor } from './faq/Editor'
import { Render as GuestRender } from './guest-card/Render'
import { Editor as GuestEditor } from './guest-card/Editor'
import { Render as PersonRender } from './person/Render'
import { Editor as PersonEditor } from './person/Editor'
import { Render as PhotoRender } from './photo/Render'
import { Editor as PhotoEditor } from './photo/Editor'
import { Render as QuoteRender } from './quote/Render'
import { Editor as QuoteEditor } from './quote/Editor'
import { Render as TextRender } from './text/Render'
import { Editor as TextEditor } from './text/Editor'
import { Render as WaRender } from './whatsapp/Render'
import { Editor as WaEditor } from './whatsapp/Editor'
import { Render as YtRender } from './youtube/Render'
import { Editor as YtEditor } from './youtube/Editor'

// Katalog blok v1 (spec §4.1). Blok Foto memakai penyimpanan berkas (9j); tanpa galeri dan tanpa blok persembahan (§4.7).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const defs: BlockDef<any>[] = [
  { type: 'text', label: 'Teks', ...text, Render: TextRender, Editor: TextEditor },
  { type: 'photo', label: 'Foto', ...photo, Render: PhotoRender, Editor: PhotoEditor },
  { type: 'quote', label: 'Kutipan ayat', ...quote, Render: QuoteRender, Editor: QuoteEditor },
  { type: 'youtube', label: 'Video YouTube', ...youtube, Render: YtRender, Editor: YtEditor },
  { type: 'whatsapp', label: 'Tombol WhatsApp', ...whatsapp, Render: WaRender, Editor: WaEditor },
  {
    type: 'guest_card',
    label: 'Ajakan kartu tamu',
    ...guestCard,
    Render: GuestRender,
    Editor: GuestEditor,
  },
  {
    type: 'person',
    label: 'Pelayan / gembala',
    ...person,
    Render: PersonRender,
    Editor: PersonEditor,
  },
  { type: 'faq', label: 'Tanya-jawab', ...faq, Render: FaqRender, Editor: FaqEditor },
  {
    type: 'contact',
    label: 'Kontak & jam kantor',
    ...contact,
    Render: ContactRender,
    Editor: ContactEditor,
  },
]

export const BLOCKS: Record<string, BlockDef> = Object.fromEntries(defs.map((d) => [d.type, d]))
export const BLOCK_TYPES = defs.map((d) => d.type)
export const MAX_BLOCKS = 30

/** Blok baru dengan isian bawaan. */
export const newBlock = (type: string, props?: unknown): Block => ({
  id: randomUUID(),
  type,
  hidden: false,
  props: props ?? BLOCKS[type].defaults,
})

/** Blok valid saja: tipe tak dikenal atau isian rusak dibuang (fail-closed, tidak merusak seluruh halaman). */
export function parseBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return []
  const out: Block[] = []
  for (const item of raw.slice(0, MAX_BLOCKS)) {
    if (typeof item !== 'object' || item === null) continue
    const { id, type, hidden, props } = item as Record<string, unknown>
    const def = typeof type === 'string' ? BLOCKS[type] : undefined
    if (!def || typeof id !== 'string') continue
    const parsed = def.schema.safeParse(props)
    if (parsed.success)
      out.push({ id, type: def.type, hidden: hidden === true, props: parsed.data })
  }
  return out
}

/**
 * Draf: blok yang dikenal boleh belum lengkap (mis. tombol WhatsApp tanpa nomor) agar pengurus bisa menyimpan
 * setengah jalan. Hanya tipe, id, dan bentuk objek yang dijaga; isi diperiksa ketat saat terbit (`parseBlocks`).
 */
export function looseBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return []
  const out: Block[] = []
  for (const item of raw.slice(0, MAX_BLOCKS)) {
    if (typeof item !== 'object' || item === null) continue
    const { id, type, hidden, props } = item as Record<string, unknown>
    if (typeof id !== 'string' || typeof type !== 'string' || !BLOCKS[type]) continue
    if (typeof props !== 'object' || props === null) continue
    out.push({ id, type, hidden: hidden === true, props })
  }
  return out
}

export type FormBlocks = { blocks: Block[]; invalid: number[] }

/** Batas panjang per isian dari formulir (atribut `maxLength` hanya di browser, jadi dijaga lagi di server). */
const FIELD_CAP = 3000

/**
 * Formulir editor → blok. Setiap blok memakai prefiks `b{i}_`. Blok yang isiannya belum valid tetap ikut
 * (isian mentah) supaya draf tersimpan; `invalid` memuat indeksnya untuk ditampilkan ke pengurus.
 */
export function blocksFromForm(fd: FormData): FormBlocks {
  const count = Math.min(Number(fd.get('count')) || 0, MAX_BLOCKS)
  const blocks: Block[] = []
  const invalid: number[] = []
  for (let i = 0; i < count; i++) {
    const type = String(fd.get(`b${i}_type`) ?? '')
    const def = BLOCKS[type]
    if (!def) continue
    const get = (f: string) => {
      const v = fd.get(`b${i}_${f}`)
      return typeof v === 'string' ? v.slice(0, FIELD_CAP) : ''
    }
    const raw = def.fromForm(get)
    const parsed = def.schema.safeParse(raw)
    if (!parsed.success) invalid.push(blocks.length)
    blocks.push({
      id: String(fd.get(`b${i}_id`) ?? '').slice(0, 64) || randomUUID(),
      type,
      hidden: fd.get(`b${i}_hidden`) === 'on',
      props: parsed.success ? parsed.data : raw,
    })
  }
  return { blocks, invalid }
}

/** Operasi tombol editor: `up:2`, `down:2`, `delete:2`, `add:text`. Indeks mengacu pada daftar blok valid. */
export function applyOp(blocks: Block[], op: string): Block[] {
  const [name, arg] = op.split(':')
  const next = [...blocks]
  const i = Number(arg)
  if (name === 'add' && BLOCKS[arg] && next.length < MAX_BLOCKS) next.push(newBlock(arg))
  else if (Number.isInteger(i) && i >= 0 && i < next.length) {
    if (name === 'delete') next.splice(i, 1)
    else if (name === 'up' && i > 0) [next[i - 1], next[i]] = [next[i], next[i - 1]]
    else if (name === 'down' && i < next.length - 1) [next[i + 1], next[i]] = [next[i], next[i + 1]]
  }
  return next
}
