'use client'

import { BTN_PRIMARY } from './ui'

/** Tombol "Cetak": membuka dialog cetak peramban (kertas diatur oleh halaman pemanggil). */
export function PrintButton() {
  return (
    <button type="button" className={BTN_PRIMARY} onClick={() => window.print()}>
      Cetak atau simpan PDF
    </button>
  )
}
