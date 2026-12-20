import Link from 'next/link'
import { branchMapsUrl } from '@/lib/branches/schema'
import type { BranchDetail } from '@/lib/data/branches'
import { BranchTicker } from './BranchTicker'
import { FIXED_LINKS } from './PublicHeader'
import { BTN_SECONDARY, NAV_LINK } from './ui'

const SERVICES = [
  ['/ajukan', 'Ajukan pelayanan'],
  ['/doa', 'Minta didoakan'],
  ['/pertama-kali', 'Baru pertama kali'],
  ['/keuangan', 'Keuangan & persembahan'],
  ['/notifikasi', 'Notifikasi & aplikasi'],
] as const

/** Footer publik (satu-satunya): identitas, kontak, dua kolom tautan, cabang, privasi. Dipakai beranda dan layout. */
export function PublicFooter(props: {
  churchName: string
  city: string
  address: string
  officeHours: string
  officeWa: string
  branches: BranchDetail[]
}) {
  const { churchName, city, address, officeHours, officeWa, branches } = props
  const link = `${NAV_LINK} text-px16 text-ink`
  const col = 'text-px13 font-bold uppercase tracking-wide text-muted'
  return (
    <footer className="mt-[2rem] flex flex-col gap-[1.3333rem] bg-card px-[1.1111rem] pb-[1.5556rem] pt-[1.5556rem] text-px15 text-muted">
      <div className="flex flex-col gap-[0.3333rem]">
        <p className="text-px19 font-extrabold leading-tight text-ink">{churchName}</p>
        {(address || city) && <p>{address || city}</p>}
        {officeHours && <p>Kantor buka {officeHours}</p>}
      </div>
      {officeWa && (
        <a href={`https://wa.me/${officeWa}`} className={`${BTN_SECONDARY} self-start`}>
          WhatsApp kantor
        </a>
      )}
      <div className="grid grid-cols-2 gap-x-[1rem] border-t border-line pt-[0.8889rem]">
        <nav aria-label="Jelajahi" className="flex flex-col">
          <p className={col}>Jelajahi</p>
          {FIXED_LINKS.slice(0, 6).map(([href, label]) => (
            <Link key={href} href={href} className={link}>
              {label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Layanan" className="flex flex-col">
          <p className={col}>Layanan</p>
          {SERVICES.map(([href, label]) => (
            <Link key={href} href={href} className={link}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
      {branches.length > 0 && <OtherBranches branches={branches} />}
      <div className="flex flex-wrap items-center justify-between gap-x-[1rem] border-t border-line pt-[0.4444rem] text-px13">
        <Link
          href="/privasi"
          className={`${NAV_LINK} font-semibold text-px15 text-primary underline underline-offset-4`}
        >
          Kebijakan privasi
        </Link>
        <p>Dibuat dengan Lit Light, gratis untuk gereja.</p>
      </div>
    </footer>
  )
}

/**
 * "Cabang lain": label di kiri, semua nama cabang di kanan (berjalan hanya bila tidak muat, lihat BranchTicker);
 * dibuka menjadi daftar dengan tautan ke Google Maps.
 */
function OtherBranches({ branches }: { branches: BranchDetail[] }) {
  return (
    <details className="group border-t border-line pt-[0.4444rem]">
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-[0.8889rem] text-px16 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="shrink-0">Cabang lain</span>
        <BranchTicker names={branches.map((b) => b.name)} />
        <span
          aria-hidden="true"
          className="shrink-0 text-px22 leading-none text-muted  group-open:rotate-90"
        >
          ›
        </span>
      </summary>
      <ul className="flex flex-col pb-[0.4444rem]">
        {branches.map((b) => (
          <li key={b.id} className="border-t border-line first:border-t-0">
            <a
              href={branchMapsUrl(b)}
              target="_blank"
              rel="noopener noreferrer"
              className="press-sm flex min-h-[56px] flex-col justify-center py-[0.4444rem]"
            >
              <span className="font-bold text-ink">{b.name}</span>
              <span className="text-px14 text-muted">
                {b.address ? `${b.address} · ` : ''}
                <span className="font-semibold text-primary underline underline-offset-4">
                  Buka di Google Maps
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}
