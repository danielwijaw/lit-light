import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  const text = props.message ? `?text=${encodeURIComponent(props.message)}` : ''
  return (
    <a
      href={`https://wa.me/${props.wa}${text}`}
      rel="noopener noreferrer"
      className="inline-flex min-h-12 items-center self-start rounded-xl bg-primary px-6 text-on-primary"
    >
      {props.label}
    </a>
  )
}
