import { Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { address: string; wa: string; hours: string }
}) {
  return (
    <Stack>
      <TextField
        name={`${prefix}address`}
        label="Alamat"
        value={props.address}
        max={200}
        rows={2}
      />
      <TextField
        name={`${prefix}hours`}
        label="Jam kantor"
        value={props.hours}
        max={200}
        rows={2}
      />
      <TextField
        name={`${prefix}wa`}
        label="WhatsApp kantor (opsional)"
        value={props.wa}
        max={25}
      />
    </Stack>
  )
}
