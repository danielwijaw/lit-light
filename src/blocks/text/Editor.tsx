import { Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { heading: string; body: string }
}) {
  return (
    <Stack>
      <TextField
        name={`${prefix}heading`}
        label="Judul (opsional)"
        value={props.heading}
        max={100}
      />
      <TextField
        name={`${prefix}body`}
        label="Isi (kosongkan satu baris untuk paragraf baru)"
        value={props.body}
        max={3000}
        rows={6}
      />
    </Stack>
  )
}
