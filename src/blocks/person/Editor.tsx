import { inputClass, Stack, TextField } from '../fields'

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: {
    name: string
    role: string
    bio: string
    photoMediaId?: string
    photoWidth?: number
    photoHeight?: number
  }
}) {
  const photo = props.photoMediaId ?? ''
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
      <input type="hidden" name={`${prefix}photoMediaId`} value={photo} />
      <input type="hidden" name={`${prefix}photoWidth`} value={props.photoWidth ?? 0} />
      <input type="hidden" name={`${prefix}photoHeight`} value={props.photoHeight ?? 0} />
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- pratinjau kecil dari berkas sendiri
        <img
          src={`/media/${photo}`}
          alt=""
          width={props.photoWidth}
          height={props.photoHeight}
          className="h-auto max-h-32 w-auto max-w-full rounded-xl"
        />
      )}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">{photo ? 'Ganti foto (opsional)' : 'Foto (opsional)'}</span>
        <input
          type="file"
          name={`${prefix}file`}
          accept="image/jpeg,image/png,image/webp"
          className={`${inputClass} py-2`}
        />
        <span className="text-sm text-muted">
          Tampil di sebelah kanan nama. JPEG, PNG, atau WebP, maksimal 5 MB; lokasi dan metadata
          dibuang.
        </span>
      </label>
      {photo && (
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" name={`${prefix}removePhoto`} className="size-6" />
          Hapus foto
        </label>
      )}
    </Stack>
  )
}
