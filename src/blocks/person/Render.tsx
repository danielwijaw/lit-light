import { CARD } from '@/components/ui'
import type { z } from 'zod'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  return (
    <section className={`${CARD} flex items-center gap-[1rem]`}>
      <div className="min-w-0 flex-1">
        <h2 className="text-px20 font-extrabold">{props.name}</h2>
        {props.role && <p className="font-semibold text-primary">{props.role}</p>}
        {props.bio && <p className="mt-2 whitespace-pre-line">{props.bio}</p>}
      </div>
      {props.photoMediaId && (
        // eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server
        <img
          src={`/media/${props.photoMediaId}`}
          alt={`Foto ${props.name}`}
          width={props.photoWidth || undefined}
          height={props.photoHeight || undefined}
          loading="lazy"
          className="aspect-[4/5] w-[6.6667rem] shrink-0 self-start rounded-2xl object-cover"
        />
      )}
    </section>
  )
}
