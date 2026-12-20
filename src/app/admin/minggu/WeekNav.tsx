import Link from 'next/link'
import { Icon } from '@/components/admin/icons'
import { BTN_SECONDARY } from '@/components/ui'

/** Pindah antar minggu: dua tombol sejajar berpanah, dipakai di kanan judul Siapkan Minggu. */
export function WeekNav({ prev, next }: { prev: string; next: string }) {
  return (
    <nav aria-label="Pindah minggu" className="flex gap-2">
      <Link href={`/admin/minggu?minggu=${prev}`} className={BTN_SECONDARY} rel="prev">
        <Icon name="back" size={16} />
        Minggu sebelumnya
      </Link>
      <Link href={`/admin/minggu?minggu=${next}`} className={BTN_SECONDARY} rel="next">
        Minggu berikutnya
        <span className="rotate-180">
          <Icon name="back" size={16} />
        </span>
      </Link>
    </nav>
  )
}
