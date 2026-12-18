import { Stack, TextField } from '../fields'
import { inputClass } from '../fields'
import { LAYOUTS } from './schema'

const LABEL = { atas: 'Foto di atas', samping: 'Foto di samping', penuh: 'Foto penuh' } as const

export function Editor({
  prefix,
  props,
}: {
  prefix: string
  props: {
    mediaId: string
    width: number
    height: number
    alt: string
    caption: string
    layout: string
  }
}) {
  return (
    <Stack>
      <input type="hidden" name={`${prefix}mediaId`} value={props.mediaId} />
      <input type="hidden" name={`${prefix}width`} value={props.width} />
      <input type="hidden" name={`${prefix}height`} value={props.height} />
      {props.mediaId && (
        // eslint-disable-next-line @next/next/no-img-element -- pratinjau kecil dari berkas sendiri
        <img
          src={`/media/${props.mediaId}`}
          alt=""
          width={props.width}
          height={props.height}
          className="h-auto max-h-40 w-auto max-w-full rounded-xl"
        />
      )}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">{props.mediaId ? 'Ganti foto' : 'Pilih foto'}</span>
        <input
          type="file"
          name={`${prefix}file`}
          accept="image/jpeg,image/png,image/webp"
          className={`${inputClass} py-2`}
        />
        <span className="text-sm text-muted">
          JPEG, PNG, atau WebP, maksimal 5 MB. Foto diperkecil otomatis dan lokasi/metadata dibuang.
        </span>
      </label>
      <TextField
        name={`${prefix}alt`}
        label="Deskripsi foto (dibacakan untuk yang tidak melihat)"
        value={props.alt}
        max={160}
      />
      <TextField
        name={`${prefix}caption`}
        label="Keterangan (opsional)"
        value={props.caption}
        max={160}
      />
      <fieldset className="grid grid-cols-3 gap-2 text-center text-sm">
        <legend className="mb-2 font-semibold">Tampilan</legend>
        {LAYOUTS.map((l) => (
          <label key={l}>
            <input
              type="radio"
              name={`${prefix}layout`}
              value={l}
              defaultChecked={props.layout === l}
              className="peer sr-only"
            />
            <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-white p-2 peer-checked:border-2 peer-checked:border-ink peer-checked:font-bold peer-focus-visible:outline peer-focus-visible:outline-2">
              {LABEL[l]}
            </span>
          </label>
        ))}
      </fieldset>
    </Stack>
  )
}
