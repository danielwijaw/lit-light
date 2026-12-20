import type { z } from 'zod'
import { BTN_SECONDARY, CARD, H2 } from '@/components/ui'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <section className={`${CARD} flex flex-col gap-2`}>
      <h2 className={H2}>Kontak & jam kantor</h2>
      {props.address && <p className="whitespace-pre-line">{props.address}</p>}
      {props.hours && <p className="whitespace-pre-line">{props.hours}</p>}
      {props.wa && (
        <a
          href={`https://wa.me/${props.wa}`}
          rel="noopener noreferrer"
          className={`${BTN_SECONDARY} mt-1 self-start`}
        >
          WhatsApp kantor
        </a>
      )}
    </section>
  )
}
