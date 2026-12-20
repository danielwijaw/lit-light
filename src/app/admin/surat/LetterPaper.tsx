import type { LetterFormat } from '@/lib/letters/builtin'
import { fillTemplate, paragraphs, type LetterVars } from '@/lib/letters/render'

/** Lembar surat (dipakai cetak, pratinjau format, dan editor). Hanya tampilan: tidak menyimpan apa pun. */
export function LetterPaper({
  format,
  vars,
  signer,
  signerTitle,
  logoUrl,
}: {
  format: Pick<LetterFormat, 'title' | 'body' | 'paper' | 'showLogo'>
  vars: LetterVars
  signer: string
  signerTitle: string
  logoUrl: string | null
}) {
  return (
    <article
      data-letter
      className={`letter letter-${format.paper.toLowerCase()} mx-auto flex w-full flex-col items-center gap-6 bg-white p-8 text-center text-black md:p-10 print:shadow-none shadow-sm ring-1 ring-line`}
    >
      {format.showLogo && logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- berkas dilayani rute /media sendiri
        <img src={logoUrl} alt="" width={72} height={72} className="size-[72px] object-contain" />
      )}
      <header>
        <p className="text-lg font-semibold">{vars.gereja}</p>
        {vars.kota && <p>{vars.kota}</p>}
      </header>
      <h2 className="text-2xl font-bold uppercase tracking-wide">
        {fillTemplate(format.title, vars)}
      </h2>
      <div className="flex flex-col gap-4">
        {paragraphs(fillTemplate(format.body, vars)).map((p, i) => (
          <p key={i} className="whitespace-pre-line text-lg">
            {p}
          </p>
        ))}
      </div>
      <footer className="mt-8 flex flex-col items-center gap-1 self-end text-center">
        <p>
          {vars.kota ? `${vars.kota}, ` : ''}
          {vars.tanggal_surat}
        </p>
        {signerTitle && <p>{signerTitle}</p>}
        <p className="mt-16 min-w-48 border-t border-black pt-1">{signer || '\u00a0'}</p>
      </footer>
    </article>
  )
}
