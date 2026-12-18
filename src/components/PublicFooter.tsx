import Link from 'next/link'

/** Footer publik (kanvas BerandaA): identitas, alamat, jam kantor, tautan penting. */
export function PublicFooter(props: {
  churchName: string
  city: string
  address: string
  officeHours: string
  officeWa: string
  branches: string[]
}) {
  const { churchName, city, address, officeHours, officeWa, branches } = props
  const a = 'inline-flex min-h-[48px] items-center font-semibold text-primary'
  return (
    <footer className="mt-[1.7778rem] flex flex-col gap-[0.5556rem] bg-card px-[1.1111rem] pb-[1.5556rem] pt-[1.3333rem] text-px15 text-muted">
      <p className="text-px16 font-extrabold text-ink">
        {churchName}
        {city && ` ${city}`}
      </p>
      {(address || officeHours) && (
        <p>
          {[address && `${address}.`, officeHours && `Kantor buka ${officeHours}.`]
            .filter(Boolean)
            .join(' ')}
        </p>
      )}
      <div className="flex flex-wrap gap-x-[1rem]">
        {officeWa && (
          <a href={`https://wa.me/${officeWa}`} className={a}>
            WhatsApp kantor
          </a>
        )}
        <Link href="/keuangan" className={a}>
          Keuangan &amp; persembahan
        </Link>
        <Link href="/privasi" className={a}>
          Kebijakan privasi
        </Link>
      </div>
      {branches.length > 1 && (
        <details>
          <summary className={`${a} cursor-pointer`}>Cabang lain</summary>
          <ul className="pb-[0.4444rem] pl-[0.8889rem]">
            {branches.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-[0.3333rem] text-px13">Dibuat dengan Lit Light, gratis untuk gereja.</p>
    </footer>
  )
}
