import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-card p-5">
      <h2 className="text-xl font-semibold">Kontak & jam kantor</h2>
      {props.address && <p className="whitespace-pre-line">{props.address}</p>}
      {props.hours && <p className="whitespace-pre-line">{props.hours}</p>}
      {props.wa && (
        <a
          href={`https://wa.me/${props.wa}`}
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center self-start underline"
        >
          WhatsApp kantor
        </a>
      )}
    </section>
  )
}
