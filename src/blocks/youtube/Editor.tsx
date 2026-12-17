import { Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: { title: string; videoId: string }
}) {
  return (
    <Stack>
      <TextField name={`${prefix}title`} label="Judul video" value={props.title} max={100} />
      <TextField
        name={`${prefix}url`}
        label="Tautan YouTube"
        value={props.videoId ? `https://youtu.be/${props.videoId}` : ''}
        max={200}
      />
    </Stack>
  )
}
