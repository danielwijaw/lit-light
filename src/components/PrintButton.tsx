'use client'

/** Tombol "Cetak": membuka dialog cetak peramban (A4/A5 diatur lewat tautan kertas di halaman). */
export function PrintButton() {
  return (
    <button
      type="button"
      className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
      onClick={() => window.print()}
    >
      Cetak atau simpan PDF
    </button>
  )
}
