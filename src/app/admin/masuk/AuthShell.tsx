import type { ReactNode } from 'react'
import { LampMark } from '@/components/PublicHeader'

export const authInput =
  'min-h-[52px] rounded-[0.7778rem] border border-primary/40 bg-white px-4 font-normal'
export const authButton = 'press min-h-[56px] rounded-2xl bg-primary px-6 font-bold text-on-primary'

/** Kartu 390 px untuk Masuk dan Verifikasi (kanvas Masuk): logo, judul, isi, bantuan di bawah. */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[390px] flex-col gap-[1rem] px-6 pb-7 pt-8">
      <div className="stagger flex flex-col items-center gap-3 text-center">
        <LampMark size={72} />
        <h1 className="text-[1.5556rem] font-extrabold">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {children}
      <p className="mt-auto text-center text-[0.7778rem] text-muted">
        Lupa kata sandi? Hubungi Admin Gereja.
        <br />
        Jemaat tidak perlu masuk — cukup buka situs gereja.
      </p>
    </main>
  )
}
