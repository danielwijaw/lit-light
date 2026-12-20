import Link from 'next/link'
import type { ReactNode } from 'react'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'

const ROW =
  'press-sm inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg border border-line bg-surface px-3.5 font-bold hover:border-primary/60 hover:bg-card'
/** Tombol kecil di baris/daftar (Lepas, Keluarkan, Aktifkan). */
export const ROW_BTN = `${ROW} text-primary`
export const ROW_BTN_DANGER = `press-sm inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg border border-red-300 bg-red-50 px-3.5 font-bold text-red-800 hover:bg-red-100`

/** Tautan aksi di baris tabel (Sunting, Buka): berbentuk tombol kecil agar jelas bisa ditekan. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="press-sm inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg border border-line bg-surface px-3.5 font-bold text-primary hover:border-primary/60 hover:bg-card"
    >
      {children}
    </Link>
  )
}

/** Baris tombol di dasar formulir buat/ubah: aksi utama di kiri, Batal kembali ke daftar. */
export function FormActions({ submit, cancel }: { submit: string; cancel: string }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-line pt-5">
      <button type="submit" className={BTN_PRIMARY}>
        {submit}
      </button>
      <Link href={cancel} className={BTN_SECONDARY}>
        Batal
      </Link>
    </div>
  )
}

/** Zona berbahaya di dasar halaman sunting (hapus): terpisah dari formulir agar tidak terklik tak sengaja. */
export function DangerZone({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-300 bg-red-50 px-5 py-4"
    >
      <div className="min-w-0">
        <h2 className="font-extrabold text-red-900">{title}</h2>
        <p className="text-px15 text-red-900/80">{description}</p>
      </div>
      {children}
    </section>
  )
}

export const DANGER_BTN =
  'press inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-red-700 bg-red-50 px-[1.1111rem] font-bold text-red-800 hover:bg-red-100'
