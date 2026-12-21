# Agent context — Lit Light

Aturan untuk **semua** AI agent (Claude, Codex, Gemini, Cursor, Copilot, …) dan manusia. Anggap tidak ada ingatan dari sesi sebelumnya: semua yang dibutuhkan ada di repo ini. File ini satu-satunya sumber aturan; `CLAUDE.md` hanya menunjuk ke sini. Alur kontribusi (manual maupun vibe coding) untuk orang luar: `CONTRIBUTING.md`.

**Lit Light** — aplikasi gereja open source (MIT) untuk gereja kecil di Indonesia: modul inti "Minggu Ini" (isi sekali → situs, warta, teks WA, slide), halaman tambahan, jemaat + family tree, penatalayanan, kalender, renungan, warta, pengajuan layanan, keuangan & persembahan (transparansi dulu, QRIS/rekening), keuangan sederhana, multi cabang, PWA + push. Produk lengkap: `docs/spec.md`.

---

## 1. Protokol setiap tugas (wajib, berurutan)

### A. Sebelum ngoding
1. Baca `docs/progress.md` §0 **Resume** (status, tugas berikutnya, pertanyaan terbuka, sesi terakhir).
2. Baca **hanya** dokumen yang relevan dengan tugas (peta di `docs/README.md`). Keputusan di `docs/progress.md` §1 sudah final kecuali owner mengubahnya — jangan diperdebatkan ulang.
3. Cek kode secara high-level: `git status`, `git log --oneline -15`, struktur folder area yang disentuh, pola yang sudah ada. Kalau dokumen dan kode beda: **kode + git adalah kebenaran**, perbaiki dokumennya di perubahan yang sama.
4. Tulis rencana 3–6 poin ke owner: apa yang dikerjakan, file yang disentuh, dokumen yang akan berubah, cara mengetes. Kalau prompt bertentangan dengan spec/keputusan, **berhenti dan tanya** dulu.

### B. Saat ngoding
- Perubahan sekecil mungkin yang memenuhi prompt + spec. Tes ditulis di perubahan yang sama.
- Ikuti §3 (engineering) dan §4 (security & privasi).

### C. Setelah ngoding — sinkronisasi (wajib)
1. Jalankan verifikasi §5 sampai hijau.
2. **Sync check:** bandingkan hasil dengan prompt asli dan spec poin per poin; sebutkan yang belum dikerjakan atau menyimpang.
3. Update dokumen **pemilik topik** yang berubah (tabel kepemilikan di `docs/README.md`), di perubahan yang sama. Satu topik = satu dokumen; dokumen lain cukup menautkan, jangan menyalin.
4. Update `docs/progress.md`: checklist fase, §0 Resume (tugas berikutnya), log sesi 1–3 baris, keputusan baru (kalau ada) di §1.
5. Laporan ke owner: ringkasan, hasil sync check, saran perintah git (§2).

---

## 2. Git: hanya menyarankan, tidak pernah mengeksekusi

- **Jangan pernah menjalankan** `git commit`, `git push`, `git merge`, `git rebase`, `git tag`, `git reset`, `git stash`, `gh pr create/merge`, atau perintah deploy (Vercel, Neon CLI ke production, DNS). Owner mereview semua perubahan dan menjalankannya sendiri.
- `git add` juga diserahkan ke owner, kecuali diminta.
- Kalau pekerjaan siap: tulis **saran perintah** di blok ```bash (satu perintah per blok) + usulan pesan commit format **Conventional Commits** (`feat(jemaat): …`, `fix(warta): …`, `docs(progress): …`, `test(…)`, `chore(deps): …`).
- Git read-only (`status`, `diff`, `log`, `branch --show-current`) boleh.
- Jangan pernah melewati hook (`--no-verify`) atau menyarankannya. Jangan amend/force-push.
- Jangan pernah commit `.env*`, secret, dump database, atau data jemaat asli.

---

## 3. Engineering rules

**Jangan over-engineering**
- YAGNI: bangun yang diminta fase sekarang, bukan "nanti mungkin perlu".
- Tidak ada abstraksi/helper generik sebelum dipakai di 3 tempat.
- Dependency baru harus punya alasan yang ditulis di laporan; kalau menyentuh jaringan/data jemaat, catat juga di `docs/security.md`. Utamakan fitur bawaan platform/Next.js.

**Jangan over-documenting**
- Jangan membuat file dokumen baru tanpa persetujuan owner; update dokumen pemilik topik.
- Log sesi maksimal 3 baris per sesi. Tidak ada konten duplikat antar dokumen.
- Komentar kode hanya untuk "kenapa", bukan "apa".

**Stack & pola**
- Next.js 16 App Router — **berbeda dari data latih lama**: baca `node_modules/next/dist/docs/` sebelum memakai API yang belum familiar. Selalu di patch terbaru (lihat `docs/security.md`).
- TypeScript `strict`. pnpm 12 (D-17), Node sesuai `.nvmrc` (26).
- Neon **hanya sebagai Postgres** (`@neondatabase/serverless`), region `aws-ap-southeast-1`; Postgres biasa (self-hosted/Docker, D-85) lewat `pg`, dipilih otomatis dari host `DATABASE_URL` di `src/lib/db/client.ts`; backend lain ada di Next.js (D-15). Migrasi SQL bernomor di `db/migrations/NNN_nama.sql`. Tanpa ORM (lihat keputusan di progress §1).
- Semua akses DB lewat `src/lib/db/*`, tidak pernah langsung dari komponen.
- Server Components default; `'use client'` hanya di leaf terkecil yang butuh interaksi.
- Mutasi lewat Server Actions dengan urutan: **authn → authz `can(user, permission, branchId)` → validasi zod → eksekusi → audit log** (untuk data sensitif).
- Auth pengurus: Better Auth self-managed di Next.js, tabel di Postgres Neon; akun dibuat Admin Gereja dan masuk dengan nama pengguna, sandi sementara wajib diganti (D-70); MFA sangat dianjurkan (D-15, D-16). Halaman/aksi memakai `getSession()`/`authorize()`; `getRawSession()` hanya untuk kerangka, keluar, dan ganti sandi. Jemaat **tidak login** (lihat spec §2).
- File: `src/lib/storage` (D-19). Kinerja & cache publik: `docs/spec.md` §5a — data pribadi tidak pernah masuk cache bersama. Styling: Tailwind v4 + design tokens (CSS variables) dari `docs/design.md`.
- Blok page builder: `src/blocks/<nama>/` berisi `schema.ts`, `Render.tsx`, `Editor.tsx` (spec §4.1).
- Teks UI Bahasa Indonesia yang hangat dan sederhana (`docs/design.md` §Bahasa). Identifier kode bahasa Inggris. Komentar boleh ID/EN.
- Aksesibilitas: WCAG 2.2 AA, font dasar publik 18px, target sentuh ≥48px.

---

## 4. Security & privasi (ringkas — detail di `docs/security.md`)

- **Tidak ada NIK/KK/KTP** (nomor maupun scan), kapan pun.
- Data jemaat **tidak pernah publik** kecuali tujuan persetujuannya mengizinkan. Tidak ada "slug rahasia" untuk data privat.
- Data anak (<18): persetujuan dari orang tua/wali yang tertaut di family tree.
- Validasi semua input dengan zod (batasi panjang teks bebas). SQL selalu berparameter.
- Jangan pernah me-log data pribadi (nama, no. HP, alamat) dan jangan menaruh data pribadi di URL.
- Secret hanya di server; `NEXT_PUBLIC_*` hanya untuk nilai non-rahasia.
- Perubahan QRIS/rekening persembahan = maker-checker (persetujuan admin kedua) + audit log.
- Header keamanan & CSP hanya dari satu tempat (`src/lib/security/headers.ts`); setiap pelonggaran CSP dicatat di `docs/security.md`.
- Supply chain: lockfile wajib, `pnpm install --frozen-lockfile` di CI, jangan setujui build script dependency tanpa alasan, jangan menambah GitHub Action tanpa pin commit SHA.

---

## 5. Quality gates (sebelum tugas disebut selesai)

- `pnpm verify` = lint + typecheck + **test:coverage ≥ 90%** (lines, statements, functions, branches) + build. CI dan pre-push gagal di bawah ambang.
- Kode baru/berubah wajib ada unit test di perubahan yang sama. Pengecualian coverage hanya untuk file generated/config, ditulis di `vitest.config.ts` beserta alasannya.
- Tes yang menyentuh SQL/skema ditulis sebagai `*.int.test.ts` di Postgres sementara (`tests/helpers/test-db.ts`), bukan ke Neon.
- Alur kritis (wizard awal, Siapkan Minggu + terbit, kartu tamu, pengajuan layanan, halaman keuangan & persembahan, publish halaman) punya tes E2E Playwright begitu alurnya ada.

---

## 6. Perintah

| Perintah | Fungsi |
|---|---|
| `pnpm install` | install (pnpm 12, Node sesuai `.nvmrc`; setup: `nvm use && npm i -g pnpm@latest-12`) |
| `pnpm dev` | dev server (bind localhost) |
| `pnpm verify` | lint, typecheck, coverage ≥90%, build — wajib hijau |
| `pnpm test` / `pnpm test:coverage` | Vitest (semua tes) |
| `pnpm test:unit` | hanya unit test + mock (tanpa DB) |
| `pnpm test:db` | hanya tes integrasi di database sementara PGlite (`*.int.test.ts`) |
| `pnpm e2e` | Playwright (mode mock; sekali: `pnpm exec playwright install chromium`) |
| `pnpm db:migrate` | jalankan migrasi ke branch Neon dev (membaca `.env.local`; jangan ke production) |
| `pnpm db:init --gereja … --nama … --email …` | buat gereja + Admin Gereja pertama di database kosong (menolak bila sudah ada gereja; lihat `docs/install.md`) |
| `pnpm db:reset-admin [--pengguna …]` | reset sandi Admin Gereja yang terkunci (sandi sementara baru, sesi dicabut; butuh akses server; lihat `docs/install.md` §4) |
| `pnpm db:seed [--with-admin\|--full]` | isi data demo fiktif ke Postgres (hanya dev/demo); `--full` = semua modul terisi, hanya di database kosong; reset otomatis demo: `docs/install.md` §9 |
| `pnpm format` / `pnpm format:check` | Prettier |

Mode data: `USE_MOCK_DATA=true` (demo, tanpa DB) atau `false` (Postgres). Tes memakai unit test + mock; akses data baru wajib lewat seam di `src/lib/data/*` yang punya cabang mock.

---

## 7. Peta repo

| Path | Isi |
|---|---|
| `docs/` | Spec, desain, security, install, insiden, progress — peta di `docs/README.md` |
| `CONTRIBUTING.md` | Cara berkontribusi: manual dan vibe coding |
| `src/app/` | Route Next.js: publik (`/`, `/warta`, `/keuangan`, …) dan `/admin`; `robots.ts`/`sitemap.ts` sadar-mode |
| `src/blocks/` | Blok page builder (`schema.ts`, `Render.tsx`, `Editor.tsx`) |
| `src/components/` | Komponen UI bersama |
| `src/lib/<domain>/` | Logika per domain (weeks, members, finance, giving, ministry, …) |
| `src/lib/data/` | Seam data: satu fungsi per kebutuhan, cabang mock + Postgres |
| `src/lib/db/`, `src/lib/auth/`, `src/lib/security/` | Akses DB, auth & otorisasi, header/CSP |
| `src/lib/landing/`, `src/app/landing/`, `src/components/landing/` | Landing page promo + penukar `LANDING_ONLY` (`docs/landing.md`); tautan sementara di `links.ts`; tangkapan layar di `public/landing/` dibuat `scripts/landing-shots.ts` |
| `src/lib/mock/` | Data dan akun demo FIKTIF (mode `USE_MOCK_DATA=true`) |
| `db/migrations/` | Migrasi SQL bernomor |
| `scripts/` | `db:migrate`, `db:init`, `db:reset-admin`, `db:seed`, `landing-shots.ts` |
| `tests/`, `e2e/` | Pembantu tes (PGlite) dan tes Playwright |
| `Dockerfile`, `docker-compose.yml`, `docker/` | Self-hosted (D-85, `docs/install.md` §10): app + Postgres + cron (`scripts/cron-runner.ts`, jadwal dari `vercel.json`) + HTTPS (Caddy/Tunnel) |
| `.github/` | CI, CodeQL, dependency review, zizmor, Dependabot, template PR |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
