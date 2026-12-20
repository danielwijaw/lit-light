import type { z } from 'zod'
import { H2 } from '@/components/ui'
import type { schema } from './schema'

/** Teks polos: paragraf dipisah baris kosong. Tidak ada HTML/markdown, jadi tidak ada celah XSS. */
export function Render({ props }: { props: z.output<typeof schema> }) {
  const paragraphs = props.body.split(/\n{2,}/).filter(Boolean)
  return (
    <section className="flex flex-col gap-3">
      {props.heading && <h2 className={H2}>{props.heading}</h2>}
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </section>
  )
}
