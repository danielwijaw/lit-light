import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <section className="rounded-2xl bg-card p-5">
      <h2 className="text-xl font-semibold">{props.name}</h2>
      {props.role && <p className="font-semibold text-primary">{props.role}</p>}
      {props.bio && <p className="mt-2 whitespace-pre-line">{props.bio}</p>}
    </section>
  )
}
