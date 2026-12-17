import type { z } from 'zod'
import type { schema } from './schema'

/** <details> bawaan browser: bisa dibuka tanpa JavaScript, ramah pembaca layar. */
export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <section className="flex flex-col gap-2">
      {props.items.map((it, i) => (
        <details key={i} className="rounded-xl bg-card p-4">
          <summary className="min-h-12 cursor-pointer font-semibold">{it.q}</summary>
          <p className="mt-2 whitespace-pre-line">{it.a}</p>
        </details>
      ))}
    </section>
  )
}
