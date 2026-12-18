import type { z } from 'zod'
import type { schema } from './schema'

const WRAP = {
  atas: 'flex flex-col gap-3',
  samping: 'flex flex-col gap-3 sm:flex-row sm:items-center',
  penuh: 'flex flex-col gap-3',
} as const
const IMG = {
  atas: 'w-full rounded-2xl',
  samping: 'w-full rounded-2xl sm:w-1/2',
  penuh: 'aspect-[16/9] w-full rounded-2xl object-cover',
} as const

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <figure className={WRAP[props.layout]}>
      {/* eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server */}
      <img
        src={`/media/${props.mediaId}`}
        alt={props.alt}
        width={props.width}
        height={props.height}
        loading="lazy"
        className={`h-auto ${IMG[props.layout]}`}
      />
      {props.caption && <figcaption className="text-muted sm:flex-1">{props.caption}</figcaption>}
    </figure>
  )
}
