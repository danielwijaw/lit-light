import Link from 'next/link'
import { BTN_PRIMARY } from '@/components/ui'
import { Logo, Stamp } from './LandingPage'

/** 404 mode landing: papan nomor lagu. Tanpa data gereja/database. */
export function LandingNotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-[3px] border-double border-ink">
        <div className="mx-auto w-full max-w-[75rem] px-5 sm:px-8">
          <Logo />
        </div>
      </header>
      <main className="flex flex-1 items-center bg-board text-on-board">
        <div className="mx-auto w-full max-w-[75rem] px-5 py-16 sm:px-8">
          <p className="flex gap-2.5" role="img" aria-label="Nomor 404">
            {['4', '0', '4'].map((d, i) => (
              <span
                key={i}
                className="tile num h-24 w-[4.2rem] text-[4.2rem] sm:h-32 sm:w-24 sm:text-[6rem]"
                aria-hidden
              >
                {d}
              </span>
            ))}
          </p>
          <h1 className="mt-8 max-w-2xl text-[2rem] font-extrabold leading-[1.08] tracking-tight sm:text-[3rem]">
            Lagu nomor 404 tidak ada di buku nyanyian.
          </h1>
          <p className="mt-4 max-w-xl text-px19 text-board-soft">
            Di situs ini hanya ada satu halaman, dan alamat yang Anda tuju bukan salah satunya. Mari
            kembali ke halaman utama.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <Link href="/" className={`${BTN_PRIMARY} !bg-accent !text-on-accent`}>
              Ke halaman utama
            </Link>
            <Stamp className="bg-on-board/95">Tidak ditemukan</Stamp>
          </div>
        </div>
      </main>
    </div>
  )
}
