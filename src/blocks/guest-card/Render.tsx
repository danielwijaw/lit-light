import Link from 'next/link'
import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <Link
      href="/pertama-kali#kartu-tamu"
      className="press flex min-h-12 flex-col justify-center rounded-2xl border-2 border-primary p-[1.1111rem]"
    >
      <span className="text-lg font-semibold text-primary">{props.heading}</span>
      {props.body && <span>{props.body}</span>}
    </Link>
  )
}
