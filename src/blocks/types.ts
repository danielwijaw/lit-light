import type { ReactNode } from 'react'
import type { z } from 'zod'

// Satu blok page builder (docs/spec.md §4.1). Menambah blok = menambah folder + satu baris di registry.ts.
export type BlockDef<S extends z.ZodType = z.ZodType> = {
  type: string
  label: string
  /** Isian bawaan saat blok baru ditambahkan (harus lolos `schema` atau minimal bisa disunting). */
  defaults: z.input<S>
  schema: S
  /** Baca isian formulir (nama tanpa prefiks) menjadi props mentah; divalidasi `schema` sesudahnya. */
  fromForm: (get: (field: string) => string) => unknown
  Render: (p: { props: z.output<S> }) => ReactNode
  Editor: (p: { prefix: string; props: z.input<S> }) => ReactNode
}

export type Block = { id: string; type: string; hidden: boolean; props: unknown }
