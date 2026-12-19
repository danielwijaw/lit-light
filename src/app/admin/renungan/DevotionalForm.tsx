import { inputClass } from '@/blocks/fields'
import { type Devotional, IMAGE_ALT_MAX, STATUS_LABELS } from '@/lib/devotionals/schema'
import { saveDevotionalAction } from './actions'

/** Formulir renungan (baru atau ubah). Cakupan hanya ditanyakan saat baru, dan hanya untuk yang boleh seluruh gereja. */
export function DevotionalForm({
  devotional,
  today,
  churchWide,
}: {
  devotional?: Devotional
  today: string
  churchWide: boolean
}) {
  const d = devotional
  return (
    <form action={saveDevotionalAction} className="flex flex-col gap-4">
      {d && <input type="hidden" name="id" value={d.id} />}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Judul</span>
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={d?.title}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tanggal tayang</span>
        <input
          type="date"
          name="publishOn"
          required
          defaultValue={d?.publishOn ?? today}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Ayat (mis. Mazmur 23:1)</span>
        <input name="verseRef" maxLength={60} defaultValue={d?.verseRef} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Kutipan ayat (pendek)</span>
        <textarea
          name="verseQuote"
          maxLength={300}
          rows={2}
          defaultValue={d?.verseQuote}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Sumber terjemahan</span>
        <input
          name="verseAttribution"
          maxLength={60}
          defaultValue={d?.verseAttribution}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Isi renungan</span>
        <textarea
          name="body"
          maxLength={6000}
          rows={10}
          defaultValue={d?.body}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Doa hari ini (opsional)</span>
        <textarea
          name="prayer"
          maxLength={500}
          rows={3}
          defaultValue={d?.prayer}
          className={inputClass}
        />
      </label>
      <fieldset className="flex flex-col gap-2 rounded-xl border border-primary/30 p-4">
        <legend className="px-1 font-semibold">Foto (opsional)</legend>
        {d?.image && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server */}
            <img
              src={`/media/${d.image.mediaId}`}
              alt={d.image.alt}
              width={d.image.width}
              height={d.image.height}
              className="h-auto max-h-48 w-auto self-start rounded-xl"
            />
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="photoRemove" className="size-6" />
              Buang foto ini
            </label>
          </>
        )}
        <label className="flex flex-col gap-1">
          <span>{d?.image ? 'Ganti foto' : 'Pilih foto'}</span>
          <input
            type="file"
            name="photoFile"
            accept="image/jpeg,image/png,image/webp"
            className={`${inputClass} py-2`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span>Deskripsi foto (wajib bila memilih foto)</span>
          <input
            name="photoAlt"
            maxLength={IMAGE_ALT_MAX}
            defaultValue={d?.image?.alt}
            className={inputClass}
          />
        </label>
        <span className="text-sm">
          JPEG, PNG, atau WebP, maksimal 5 MB; lokasi dan metadata dibuang. Foto tampil publik:
          pastikan orang di foto setuju, dan untuk anak minta izin orang tuanya.
        </span>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Penulis</span>
        <input name="author" maxLength={80} defaultValue={d?.author} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Status</span>
        <select name="status" defaultValue={d?.status ?? 'draf'} className={inputClass}>
          {(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <span className="text-sm">
          Terbit dengan tanggal tayang di depan = terjadwal: tampil di situs pada hari itu.
        </span>
      </label>
      {!d && (
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Untuk</span>
          <select name="scope" defaultValue="branch" className={inputClass}>
            <option value="branch">Cabang ini</option>
            {churchWide && <option value="church">Seluruh gereja</option>}
          </select>
        </label>
      )}
      {d && <input type="hidden" name="scope" value={d.branchId === null ? 'church' : 'branch'} />}
      <button
        type="submit"
        className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
      >
        {d ? 'Simpan perubahan' : 'Simpan renungan'}
      </button>
    </form>
  )
}
