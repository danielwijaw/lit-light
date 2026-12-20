import type { z } from 'zod'
import { BTN_PRIMARY } from '@/components/ui'
import type { schema } from './schema'

export function Render({ props }: { props: z.output<typeof schema> }) {
  const text = props.message ? `?text=${encodeURIComponent(props.message)}` : ''
  return (
    <a
      href={`https://wa.me/${props.wa}${text}`}
      rel="noopener noreferrer"
      className={`${BTN_PRIMARY} self-start`}
    >
      {props.label}
    </a>
  )
}
