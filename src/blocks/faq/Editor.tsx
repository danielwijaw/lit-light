import { Stack, TextField } from '../fields'
import { FAQ_SLOTS } from './schema'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { items: { q: string; a: string }[] }
}) {
  return (
    <Stack>
      {Array.from({ length: FAQ_SLOTS }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <TextField
            name={`${prefix}q${i}`}
            label={`Pertanyaan ${i + 1}`}
            value={props.items[i]?.q}
            max={150}
          />
          <TextField
            name={`${prefix}a${i}`}
            label={`Jawaban ${i + 1}`}
            value={props.items[i]?.a}
            max={600}
            rows={2}
          />
        </div>
      ))}
    </Stack>
  )
}
