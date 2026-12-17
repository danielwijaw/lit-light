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
      <TextField name={`${prefix}heading`} label="Judul" value={props.heading} max={100} />
      <TextField name={`${prefix}body`} label="Ajakan singkat" value={props.body} max={300} />
    </Stack>
  )
}
