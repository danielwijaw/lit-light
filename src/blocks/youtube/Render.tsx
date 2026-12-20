import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <a
      href={`https://www.youtube.com/watch?v=${props.videoId}`}
      rel="noopener noreferrer"
      className="press flex min-h-12 flex-col justify-center rounded-2xl bg-board p-[1.1111rem] text-on-board"
    >
      <span className="text-lg font-semibold">{props.title || 'Tonton video'}</span>
      <span>Buka di YouTube</span>
    </a>
  )
}
