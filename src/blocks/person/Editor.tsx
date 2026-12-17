import { Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { name: string; role: string; bio: string }
}) {
  return (
    <Stack>
      <TextField name={`${prefix}name`} label="Nama" value={props.name} max={80} />
      <TextField
        name={`${prefix}role`}
        label="Peran (mis. Gembala Sidang)"
        value={props.role}
        max={80}
      />
      <TextField
        name={`${prefix}bio`}
        label="Perkenalan singkat"
        value={props.bio}
        max={500}
        rows={4}
      />
    </Stack>
  )
}
