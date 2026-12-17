import { inputClass } from '@/blocks/fields'
import { anonymizeMemberAction, eraseMemberAction } from './erasure-actions'

/** Hak subjek data (UU PDP): unduh salinan, anonimkan, hapus permanen. Hanya ditampilkan untuk pemegang izin. */
export function DataRights({ memberId, anonymized }: { memberId: string; anonymized: boolean }) {
  return (
    <section id="hak-data" aria-labelledby="hak" className="flex flex-col gap-4">
      <h2 id="hak" className="text-xl font-semibold">
        Data pribadi dan hak jemaat
      </h2>
      <p>
        Atas permintaan jemaat atau walinya, Admin Gereja dapat memberi salinan data, menganonimkan,
        atau menghapusnya. Tindakan ini tercatat di log audit (tanpa nama).
      </p>
      {/* berkas unduhan, bukan halaman: <a> biasa */}
      <a
        className="inline-flex min-h-12 items-center self-start rounded-xl border border-primary px-6"
        href={`/admin/jemaat/${memberId}/data`}
      >
        Unduh salinan data (JSON)
      </a>
      {anonymized ? (
        <p role="note" className="rounded-xl bg-accent/20 p-4">
          Data pribadi jemaat ini sudah dianonimkan. Yang tersisa hanya tahun lahir, jenis kelamin,
          dan status untuk statistik.
        </p>
      ) : (
        <form
          action={anonymizeMemberAction}
          className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4"
        >
          <input type="hidden" name="memberId" value={memberId} />
          <h3 className="text-lg font-semibold">Anonimkan</h3>
          <p>
            Menghapus nama, panggilan, WhatsApp, tanggal dan bulan lahir, tanggal baptis/sidi/nikah,
            serta rumah tangga (dan alamatnya bila tak ada anggota lain). Semua persetujuan ditarik.
            Tahun lahir, jenis kelamin, dan status tetap ada agar statistik tidak berubah.
          </p>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="mengerti" value="ya" className="mt-1 size-6" />
            <span>Saya mengerti ini tidak dapat dibatalkan.</span>
          </label>
          <button
            type="submit"
            className="min-h-12 self-start rounded-xl border border-primary px-8"
          >
            Anonimkan jemaat ini
          </button>
        </form>
      )}
      <form
        action={eraseMemberAction}
        className="flex flex-col gap-3 rounded-2xl border border-red-700/50 p-4"
      >
        <input type="hidden" name="memberId" value={memberId} />
        <h3 className="text-lg font-semibold">Hapus permanen</h3>
        <p>
          Menghapus seluruh data jemaat ini beserta hubungan keluarga dan catatan persetujuannya.
          Tidak dapat dibatalkan.
        </p>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Ketik HAPUS untuk melanjutkan</span>
          <input name="konfirmasi" autoComplete="off" className={inputClass} />
        </label>
        <button type="submit" className="min-h-12 self-start rounded-xl bg-red-800 px-8 text-white">
          Hapus permanen
        </button>
      </form>
    </section>
  )
}
