import { Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { label: string; wa: string; message: string }
}) {
  return (
    <Stack>
      <TextField name={`${prefix}label`} label="Tulisan tombol" value={props.label} max={60} />
      <TextField
        name={`${prefix}wa`}
        label="Nomor WhatsApp (mis. 0812…)"
        value={props.wa}
        max={25}
      />
      <TextField
        name={`${prefix}message`}
        label="Pesan awal (opsional)"
        value={props.message}
        max={200}
      />
    </Stack>
  )
}
