// Satu-satunya daftar tempat gambar unggahan dirujuk (D-75). Pencari berkas yatim memakai ini; berkas yang masih
// dirujuk tidak pernah ditandai atau dihapus. Slot baru WAJIB ditambahkan di sini: `references.int.test.ts`
// memeriksa skema dan gagal bila ada kolom FK ke `media` atau kolom jsonb yang belum diputuskan.

/** Kolom uuid yang menunjuk `media.id`. */
export const MEDIA_FK_REFS = [
  { table: 'churches', column: 'logo_media_id' },
  { table: 'devotionals', column: 'image_media_id' },
] as const

/** Kolom jsonb yang memuat `mediaId` di dalamnya (foto di draf/terbit Minggu Ini, blok halaman, sambutan, keuangan). */
export const MEDIA_JSON_REFS = [
  { table: 'weeks', column: 'draft' },
  { table: 'weeks', column: 'published' },
  { table: 'pages', column: 'draft' },
  { table: 'pages', column: 'published' },
  { table: 'church_welcome', column: 'content' },
  { table: 'finance_public_summaries', column: 'photo' },
] as const

/** Kolom jsonb yang sudah diperiksa dan memang tidak memuat gambar. Ditulis eksplisit agar kolom baru dipikirkan. */
export const NON_MEDIA_JSON = [
  'audit_log.details',
  'finance_public_summaries.totals',
  'finance_public_summaries.stories',
  'service_requests.answers',
] as const

/**
 * Ekspresi SQL "id media ini masih dirujuk". Nama tabel/kolom hanya dari konstanta di atas (bukan input), id selalu
 * lewat parameter/kolom. jsonb dicari sebagai teks: uuid acak 36 karakter, jadi tak ada salah cocok.
 */
export function referencedSql(idExpr: string): string {
  const fk = MEDIA_FK_REFS.map(
    (r) => `EXISTS (SELECT 1 FROM ${r.table} WHERE ${r.column} = ${idExpr})`,
  )
  const json = MEDIA_JSON_REFS.map(
    (r) =>
      `EXISTS (SELECT 1 FROM ${r.table} WHERE position(${idExpr}::text in ${r.column}::text) > 0)`,
  )
  return [...fk, ...json].join(' OR ')
}
