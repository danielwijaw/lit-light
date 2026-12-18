'use client'

import { useState } from 'react'
import { inputClass } from '@/blocks/fields'

type Row = { id: number; value: string }

/** Daftar lagu bernomor: tambah dan hapus baris. Tanpa JavaScript tetap ada baris yang bisa diisi. */
export function SongList({ name, initial }: { name: string; initial: string[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    [...initial, ''].map((value, id) => ({ id, value })),
  )
  const [nextId, setNextId] = useState(initial.length + 1)

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex list-none flex-col gap-[0.6rem] p-0">
        {rows.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[2.25rem_1fr_3rem] items-center gap-[0.6rem]">
            <span className="num text-2xl text-primary" aria-hidden="true">
              {i + 1}
            </span>
            <input
              name={name}
              aria-label={`Lagu ${i + 1}`}
              maxLength={120}
              defaultValue={r.value}
              className={inputClass}
            />
            <button
              type="button"
              aria-label={`Hapus lagu ${i + 1}`}
              onClick={() => setRows((cur) => cur.filter((x) => x.id !== r.id))}
              className="min-h-12 rounded-xl bg-surface"
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => {
          setRows((cur) => [...cur, { id: nextId, value: '' }])
          setNextId(nextId + 1)
        }}
        className="min-h-12 self-start rounded-xl bg-soft px-[1.1rem] font-bold text-on-soft"
      >
        Tambah lagu
      </button>
    </div>
  )
}
