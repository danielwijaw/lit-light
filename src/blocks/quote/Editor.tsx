import { Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { reference: string; text: string; attribution: string }
}) {
  return (
    <Stack>
      <TextField
        name={`${prefix}reference`}
        label="Ayat (mis. Yohanes 1:5)"
        value={props.reference}
        max={60}
      />
      <TextField
        name={`${prefix}text`}
        label="Kutipan singkat"
        value={props.text}
        max={400}
        rows={3}
      />
      <TextField
        name={`${prefix}attribution`}
        label="Terjemahan (mis. TB)"
        value={props.attribution}
        max={80}
      />
    </Stack>
  )
}
