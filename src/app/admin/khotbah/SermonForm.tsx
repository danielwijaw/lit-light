import { inputClass } from '@/blocks/fields'
import { type Sermon, STATUS_LABELS } from '@/lib/sermons/schema'
import { saveSermonAction } from './actions'

/** Formulir khotbah (baru atau ubah): tautan video + ringkasan 3–5 kalimat dari tim media. */
export function SermonForm({ sermon, today }: { sermon?: Sermon; today: string }) {
  const s = sermon
  return (
    <form action={saveSermonAction} className="flex flex-col gap-4">
      {s && <input type="hidden" name="id" value={s.id} />}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Judul</span>
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={s?.title}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tanggal khotbah</span>
        <input
          type="date"
          name="preachedOn"
          required
          defaultValue={s?.preachedOn ?? today}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Pengkhotbah</span>
        <input name="preacher" maxLength={80} defaultValue={s?.preacher} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Ayat (mis. Yohanes 1:5)</span>
        <input name="verseRef" maxLength={60} defaultValue={s?.verseRef} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tautan video (https)</span>
        <input
          type="url"
          name="videoUrl"
          maxLength={300}
          defaultValue={s?.videoUrl}
          className={inputClass}
        />
        <span className="text-sm">
          Video tetap di YouTube atau layanan Anda; kami hanya menautkannya.
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Ringkasan (3–5 kalimat)</span>
        <textarea
          name="summary"
          maxLength={800}
          rows={5}
          defaultValue={s?.summary}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Status</span>
        <select name="status" defaultValue={s?.status ?? 'draf'} className={inputClass}>
          {(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]).map((k) => (
            <option key={k} value={k}>
              {STATUS_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
      >
        {s ? 'Simpan perubahan' : 'Simpan khotbah'}
      </button>
    </form>
  )
}
