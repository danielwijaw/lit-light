import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <figure className="rounded-2xl border-l-4 border-accent bg-card p-5">
      <blockquote className="text-xl">{props.text}</blockquote>
      <figcaption className="mt-2 font-semibold text-primary">
        {props.reference}
        {props.attribution && <span className="font-normal"> ({props.attribution})</span>}
      </figcaption>
    </figure>
  )
}
