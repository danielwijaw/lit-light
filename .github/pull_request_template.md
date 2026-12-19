## Apa & kenapa

<!-- 1–3 kalimat. Tautkan prompt/issue. -->

## Checklist (AGENTS.md §1C & §5)

- [ ] `pnpm verify` hijau (lint, typecheck, coverage ≥90%, build)
- [ ] Tes baru/berubah untuk kode yang berubah
- [ ] Sync check: hasil sesuai prompt & `docs/spec.md` (sebutkan yang menyimpang)
- [ ] Dokumen pemilik topik diperbarui (`docs/README.md`), tanpa duplikasi
- [ ] `docs/progress.md` diperbarui (checklist, Resume, log sesi, keputusan baru)
- [ ] Tidak ada PII di log/URL, tidak ada NIK, input divalidasi zod
- [ ] Dependency baru (jika ada) beralasan & dicatat; Action baru dipin SHA
- [ ] Tidak ada `.env*`, rahasia, atau data jemaat asli di perubahan
- [ ] Bila dibantu AI: seluruh diff sudah saya baca, dan alat yang dipakai disebut di bawah (lihat `CONTRIBUTING.md` §4)

## Dibantu AI? (opsional)

<!-- Contoh: "Claude Code untuk rencana + implementasi; saya review dan jalankan pnpm verify sendiri." -->
