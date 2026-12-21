# Security & privasi — Lit Light

> Pemilik topik: standar, threat model, kontrol teknis, header/CSP, supply chain, kewajiban PDP, temuan & pengecualian.
> Baseline riset: 16 Des 2026. Update dokumen ini setiap kali header, dependency, env var, auth, atau penanganan data berubah.

## 1. Standar acuan

- **OWASP Top 10:2025** (rilis Nov 2025; dua kategori baru: Software Supply Chain Failures, Mishandling of Exceptional Conditions) — pemetaan di §3.
- **UU 27/2022 (PDP)** — berlaku penuh. **PP 33/2026** (pelaksana UU PDP, 225 pasal) diundangkan 16 Jul 2026, **efektif 16 Jan 2027**: mekanisme persetujuan, verifikasi persetujuan orang tua untuk data anak, notifikasi insiden berbasis tenggat 3×24 jam, DPO, transfer lintas negara.
- **PP 17/2025 (PP Tunas)** — pelindungan anak di sistem elektronik, termasuk persetujuan orang tua/wali.
- **PP 71/2019** Ps. 21(1) — PSE lingkup privat boleh menyimpan data di dalam dan/atau luar Indonesia (Neon Singapore OK).
- **Permenkominfo 5/2020** — pendaftaran PSE lingkup privat; Komdigi menegakkannya aktif sepanjang 2026. Tiap gereja perlu mengecek apakah instalasinya masuk kriteria (checklist panduan instalasi, bukan klaim kami).
- **UU 9/1961** Ps. 2(2) — pengumpulan uang yang diwajibkan hukum agama / lingkungan terbatas tidak butuh izin (halaman persembahan untuk jemaat).

Setiap gereja yang memasang Lit Light adalah **pengendali data**; proyek open source ini menyediakan fitur supaya mereka bisa patuh.

## 2. Threat model (ringkas)

| # | Ancaman | Dampak | Kontrol utama |
|---|---|---|---|
| T1 | Akun pengurus dibobol (password lemah, phishing) | Kebocoran data jemaat/anak, QRIS ditukar | MFA sangat dianjurkan untuk role sensitif (tidak wajib, D-16), sesi pendek, re-auth aksi kritis, maker-checker QRIS, audit + notifikasi admin |
| T2 | Broken access control antar cabang/role | Pengurus cabang A melihat data cabang B | `can(user, perm, branchId)` di setiap Server Action/query + constraint DB + tes otorisasi (RLS Postgres belum dipasang, kandidat lapisan kedua) |
| T3 | Data privat bocor ke publik (slug, cache, warta) | Pelanggaran PDP | Lapis akses di spec §2, filter persetujuan di query publik, snapshot warta hanya data opt-in, cache publik tidak pernah memuat data pengurus |
| T4 | Spam/abuse form publik & push | Banjir pengajuan, notifikasi palsu | Honeypot, rate limit, zod + batas panjang, verifikasi WA oleh sekretariat |
| T5 | Supply chain (npm worm, Action disusupi) | Pencurian secret, kode berbahaya | §6 |
| T6 | Kerentanan framework (Next.js/React) | RCE/DoS | §5 |
| T7 | Upload file berbahaya / metadata | XSS via SVG, lokasi GPS di EXIF | Hanya JPEG/PNG/WebP, re-encode server-side, hapus EXIF, tolak SVG |
| T8 | Integritas konten: situs disusupi spam judi/defacement (pola umum situs gereja/kampus/pemerintah berbasis CMS ber-plugin; ditemukan teks spam kasino di beranda situs jemaat, riset 17 Des 2026) | Nama gereja tercemar, jemaat diarahkan ke situs jahat | Tanpa plugin pihak ketiga & tanpa HTML mentah dari pengurus; rich text disanitasi (allowlist tag); CSP; dependensi diperbarui Dependabot; konten publik hanya dari data terstruktur; audit log untuk setiap terbit |
| T9 | Permohonan doa & kartu tamu bocor atau disalahgunakan | Data sensitif (sering berisi kondisi kesehatan/keluarga) terbuka | Hanya pemegang `prayer.read`/`guest.manage`; tidak pernah publik tanpa izin eksplisit; retensi pendek + hapus otomatis; tidak masuk log/notifikasi isi lengkap |

## 3. Pemetaan OWASP Top 10:2025

| Kategori | Kontrol di Lit Light |
|---|---|
| A01 Broken Access Control (termasuk SSRF) | Otorisasi server-side per aksi + per cabang, deny-by-default; tidak ada fetch ke URL bebas dari input user |
| A02 Security Misconfiguration | Header & CSP dari satu modul, env tervalidasi zod saat boot, `next dev` hanya bind localhost |
| A03 Software Supply Chain Failures | §6 |
| A04 Cryptographic Failures | HTTPS + HSTS, token perangkat disimpan sebagai hash, secret di env server |
| A05 Injection | SQL berparameter saja, zod di semua input, output di-escape React, rich text disanitasi |
| A06 Insecure Design | Threat model §2, maker-checker pembayaran, data minimum (tanpa NIK) |
| A07 Authentication Failures | Better Auth self-managed, MFA dianjurkan, rate limit login (magic link sekali pakai bila nanti diaktifkan, D-70 menundanya) |
| A08 Software or Data Integrity Failures | Lockfile, Actions dipin SHA, snapshot warta immutable, audit log |
| A09 Security Logging & Alerting Failures | Audit log aksi sensitif (tanpa PII di log aplikasi), notifikasi admin untuk perubahan QRIS/role |
| A10 Mishandling of Exceptional Conditions | Error boundary + halaman error ramah, tidak membocorkan stack trace, fail-closed pada error otorisasi |

## 4. Kontrol teknis

**Auth & sesi:** Better Auth self-managed di Next.js; users & sessions di tabel Postgres kita sendiri (D-15; Managed Better Auth Neon belum punya MFA per 16 Des 2026). **MFA (TOTP) sangat dianjurkan, tidak wajib** (D-16): Admin Gereja & Bendahara diingatkan berkala, ada lencana "belum MFA" di daftar pengurus, dan admin lain bisa melihat siapa yang belum. Sesi admin pendek + re-auth (password/magic link) untuk aksi kritis (hapus data, ubah QRIS, ubah role). Karena MFA opsional, maker-checker QRIS dan audit log adalah pengaman utama T1. Konfigurasi saat ini (`src/lib/auth/auth.ts`): pendaftaran publik **ditutup** (akun dibuat server-side/undangan), password minimal 8 karakter (turun dari 12 pada D-70 supaya akun buatan admin bisa dipakai pengurus awam; ditambal daftar sandi umum di `src/lib/auth/passwords.ts`, batas 128, dan MFA tetap dianjurkan), sesi 3 hari dengan `freshAge` 5 menit untuk aksi kritis, rate limit login disimpan di database (30 permintaan/menit), plugin `twoFactor` (TOTP) dan `username` (D-70). **Akun pengurus (10a):** dibuat Admin Gereja dengan sandi sementara acak yang wajib diganti saat masuk pertama (`user.mustChangePassword`; `getSession()` mengalihkan ke `/admin/ganti-sandi` sehingga halaman dan aksi lain tertutup, fail-closed); akun nonaktif (`user.disabledAt`) dianggap tanpa sesi dan sesinya dicabut. **Pembatasan percobaan masuk:** 5 gagal dalam 15 menit per nama pengguna/email dikunci sementara (`login_attempts`, hanya hash pengenal, tanpa IP); konsekuensinya orang lain dapat mengunci akun yang sengaja ditebak 15 menit, dipilih daripada tebakan tanpa batas. Endpoint HTTP Better Auth (`/api/auth/*`) tidak lewat penghitung ini; mereka dijaga rate limit bawaan Better Auth (database). Jalan darurat Admin Gereja terakhir lupa sandi: `pnpm db:reset-admin` (butuh akses server, tercatat di audit sebagai `staff.password_reset_cli`). **Mode mock (`USE_MOCK_DATA=true`, D-21) hanya untuk demo:** akun demo berkata sandi publik di repo dan ditampilkan di halaman masuk; datanya fiktif di memori, tidak menyentuh database. Jangan menyalakannya pada instalasi gereja sungguhan. `pnpm db:seed --with-admin` menaruh akun yang sama di Postgres — hanya untuk branch dev/demo. `/admin` dialihkan ke halaman masuk oleh `src/proxy.ts` bila tidak ada cookie sesi (optimistis); keabsahan sesi tetap diperiksa di halaman. Tabel auth ada di Postgres kita (`db/migrations/001_auth.sql`), bukan di layanan terkelola, sehingga data bisa dipindah ke Postgres mana pun.

**Otorisasi (terimplementasi):** `can(user, permission, branchId)` di `src/lib/auth/permissions.ts` (deny-by-default, peran tak dikenal ditolak, konten lintas cabang hanya Admin Gereja); helper `authorize()` di `src/lib/auth/authorize.ts` menjalankan authn → authz, mencatat penolakan (`authz.denied`) lalu melempar `ForbiddenError` (fail-closed). Grant dibaca dari `user_roles` (constraint DB: Admin Gereja lintas cabang, peran lain satu cabang, tanpa duplikat). Matriks: `spec.md` §2a. Setiap Server Action: authn → `can(user, permission, branchId)` → zod → eksekusi → audit. RLS Postgres **belum diterapkan** (tidak ada di migrasi); lapisan kedua yang ada: constraint DB, pernyataan SQL atomik untuk aturan kritis, dan tes otorisasi.

**Audit log (terimplementasi):** tabel `audit_log` **append-only** (trigger menolak UPDATE/DELETE/TRUNCATE; diuji), tanpa FK ke akun sehingga jejak bertahan setelah akun dihapus. `recordAudit()` (`src/lib/data/audit.ts`) memvalidasi zod: format aksi `domain.nama_aksi`, rincian hanya nilai primitif, dan **menolak kunci yang terlihat seperti data pribadi** (nama, email, telepon, alamat, dll). Sudah tercatat: `auth.login`, `auth.login_failed` (tanpa email), `auth.login_locked`, `auth.password_changed`, `auth.logout`, `authz.denied`, `staff.created`/`staff.password_reset`/`staff.disabled`/`staff.enabled` (id akun saja, tanpa nama pengguna dan tanpa sandi). Pembacaan butuh `audit.read` (Admin Gereja). Sejak 8c juga: `auth.mfa_*`, `retention.purged`, `retention.settings_saved`, `role.granted`/`role.revoked` (id akun + kode peran, tanpa nama/email), dan aksi data per modul.

**Data pribadi & persetujuan:**
- Tidak ada NIK/KK/KTP (nomor maupun scan).
- `consents` per tujuan, bisa ditarik; data anak hanya dengan persetujuan orang tua/wali yang tertaut di family tree.
- Data anak dari form pengajuan (D-73, 11b): hanya nama + tanggal lahir, diisi oleh orang tua/wali yang menyatakan persetujuan di form; tidak ada kontak anak. Menjadi data jemaat hanya lewat klik pengurus setelah pratinjau dan pengajuan Selesai, tertaut sebagai anak orang tua tertaut (tanpa persetujuan publikasi apa pun: tetap tidak tampil publik). Salinan di pengajuan ikut terhapus oleh masa simpan; audit hanya id pengajuan.
- Hak subjek data: lihat, ekspor (JSON/PDF), koreksi, hapus/anonimkan.
- Tidak me-log PII; tidak ada PII di URL/query string.
- Retensi: jemaat pindah/meninggal → arsip; data kontak dihapus setelah N tahun (dapat diatur).
- **Permohonan doa** (`spec.md` §4.12): dapat berisi data kesehatan (data spesifik UU PDP). Persetujuan di form; hanya `prayer.read`; notifikasi pengurus tanpa isi doa ("Ada 1 permohonan doa baru"); masuk pokok doa warta hanya bila pemohon mencentang izin dan tanpa detail pribadi; dihapus otomatis 90 hari setelah ditutup (dapat diatur, maks. 1 tahun).
- **Kartu tamu** (`spec.md` §4.11): persetujuan di form; hanya `guest.manage`; dihapus otomatis 12 bulan bila tidak menjadi jemaat (dapat diatur).
- **Dukacita/sukacita** di beranda & warta hanya atas izin keluarga; tidak memuat penyebab kematian atau info kesehatan.

**Header (dari `src/lib/security/headers.ts`):** CSP **hibrid** (D-20): `/admin` memakai nonce + hash skrip shell PPR (tanpa `strict-dynamic`, tanpa `unsafe-inline`) (via `src/proxy.ts`, `Cache-Control: private, no-store`); halaman publik yang ter-cache memakai CSP statis dari `next.config` (`'unsafe-inline'` untuk script/style, F-01). Keduanya: `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. Plus HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` minimal, COOP. Setiap pelonggaran dicatat di §8.

**Mode `LANDING_ONLY` (D-83):** `src/proxy.ts` mendekode jalur lalu hanya meloloskan `/` (→ `/landing`) dan kartu OG-nya; semua jalur lain (termasuk `/admin`, `/api`) 404, kecuali berkas statis yang disebut persis di matcher. Landing memakai CSP publik yang sama (F-01), tanpa skrip, analitik, cookie, atau koneksi pihak ketiga; tautan keluar `rel="noopener noreferrer"`; JSON-LD inline statis (bukan input pengguna, `<` di-escape). Robots/sitemap sadar-mode.

**Upload:** JPEG/PNG/WebP saja, batas ukuran, re-encode + hapus EXIF di server, nama file acak, disimpan lewat `src/lib/storage` (D-19). **SVG ditolak.** *Diterapkan 9j:* dependensi `sharp` (libvips prebuilt, tanpa skrip install; memproses gambar di server, tanpa jaringan) `@vercel/blob` dan `pg` (driver Postgres biasa untuk self-hosted/Docker; hanya bicara ke `DATABASE_URL`, tanpa jaringan lain) (mengirim gambar yang sudah di-encode ulang ke Vercel Blob dengan akses **private**, token `BLOB_READ_WRITE_TOKEN` hanya server). Batas 5 MB dan 40 juta piksel; hasil selalu WebP tanpa EXIF; self-hosted (`STORAGE_DIR`) menulis berkas yang sama ke disk dengan jalur yang dijaga agar tak keluar folder; nama berkas UUID (nama asli tidak disimpan/diaudit); dilayani rute `/media/<id>` dengan `nosniff`, sehingga CSP `img-src 'self'` tidak dilonggarkan. Foto jemaat/orang tidak boleh diunggah lewat fitur ini.

**Foto renungan & kartu (12b):** foto lewat jalur upload yang sama (publik, alt wajib; pengurus diingatkan meminta izin orang di foto, anak lewat orang tua). Kartu OG/story/ayat digambar server dari foto yang diubah ke JPEG (Satori tak bisa WebP), tanpa data pribadi. `/renungan/<id>/kartu` hanya melayani renungan yang sudah tayang dan punya kutipan (selain itu 404; id divalidasi), `Cache-Control` publik 5 menit karena isinya sudah publik. Story warta (`/warta/<tanggal>/story/<n>`) tetap `private, no-store`.

**Notifikasi internal pengurus (10b, D-71):** isi notifikasi dan push **hanya** dari templat tetap di kode per jenis (`kinds.ts`), pemanggil tak bisa menyisipkan teks, jadi nama/HP/isi pengajuan tak pernah masuk tabel atau push service. `staff_notifications.url` dibatasi CHECK ke jalur di situs ini (cegah tautan keluar dari notifikasi). Setiap aksi baca/tandai hanya menyentuh baris milik `user_id` sesi. `staff_push_subscriptions` terikat akun (cascade saat akun dihapus), endpoint divalidasi seperti push publik (https + push service dikenal) dan tidak pernah di-log; langganan mati (404/410) dibuang. Penerima diseleksi dengan `can()` yang sama dengan otorisasi aksi dan akun nonaktif dikecualikan. Pengirim membungkus semua galat (tidak di-log) agar pengajuan/usulan tak gagal karena notifikasi.

**Push:** kunci VAPID private di server saja; endpoint langganan divalidasi (https, host push service yang dikenal); token perangkat disimpan sebagai hash dan bisa dicabut.

**Petugas publik (D-51):** nama petugas hanya tampil publik dengan persetujuan `warta` aktif; diambil langsung per permintaan (tidak di cache bersama) sehingga penarikan persetujuan seketika berlaku; hanya nama panggilan/"Nama depan + inisial".

**Keuangan (D-57):** hanya `finance.read/write`; tak ada data per jemaat; keterangan bebas tak masuk audit; CSV menetralkan rumus dan `no-store`; tutup buku mengunci catatan, buka kembali butuh `giving.approve` + audit.

**Halaman keuangan publik (D-58):** hanya total per kategori dari bulan tertutup + cerita pengurus; rekening wajib maker-checker (SQL menolak penyetuju = pengaju), tiap usulan/keputusan diaudit tanpa nomor/nama; halaman tak di-cache bersama; mode `tautan` bukan kontrol akses (datanya memang publik), hanya tak dipajang.

**QRIS (D-59):** dependensi `qrcode-generator` (MIT, tanpa dependensi turunan, murni komputasi lokal, tidak menyentuh jaringan/data jemaat); isi QR hanya teks yang lolos pemeriksaan CRC/EMV dan disetujui admin kedua; gambar dibuat di server (data URI, CSP `img-src data:` sudah ada, tak ada pelonggaran).

**Warta publik (D-54, D-55):** petugas, ulang tahun, dan pokok doa diambil langsung per permintaan (tak masuk cache bersama) supaya penarikan persetujuan/penutupan berlaku seketika. Pokok doa publik hanya teks tulisan pengurus (bukan isi permohonan); ulang tahun hanya dengan persetujuan `ulang_tahun`, tanpa tahun lahir.

**Komsel (D-65):** tabel `komsel` sengaja tanpa alamat rumah dan tanpa kontak pribadi pemimpin (hanya wilayah umum + nama panggilan); kontak publik lewat WA kantor gereja (`office_wa`), pesan WA hanya memuat nama komsel. Pencarian = saringan teks/hari/cabang di server, tanpa geolokasi. Kelola butuh `komsel.manage` per cabang; audit tanpa nama/wilayah.

**Pengajuan layanan (D-52):** form publik tanpa login; tak ada NIK/KK/KTP (kolom tak ada, isian 16+ digit ditolak, dokumen hanya dicentang pengurus). Pemohon melacak lewat kode acak 256-bit yang hanya disimpan sebagai hash; halaman status tak memuat data pribadi dan `noindex`. Anti-spam: honeypot + batas per cabang (bukan per IP, IP tak disimpan). Retensi 90 hari setelah ditutup / 12 bulan bila terbuka; audit tanpa isi. Saat selesai, data jemaat hanya diisi (tanggal baptis/sidi/nikah) bila kosong dan jemaat ditautkan pengurus; tak ada penimpaan.

**Surat & piagam (D-74):** surat memuat data pribadi (nama, tanggal baptis/sidi/nikah): hanya `member.read` di cabang itu, halaman dinamis tanpa cache bersama, id jemaat (bukan nama) di URL, penandatangan/tanggal hanya di peramban, audit `letter.opened` memuat id + jenis. Format buatan gereja hanya teks dengan penanda, tanpa data jemaat; diubah Admin Gereja saja. Tanpa dependensi baru.

**Perangkat jemaat (D-48):** jemaat tidak punya akun; akses lewat token perangkat 256-bit (`crypto.randomBytes`) yang hanya disimpan sebagai hash SHA-256, cookie httpOnly + SameSite lax (+ Secure di produksi), dapat dicabut pengurus atau jemaat sendiri, dicabut otomatis saat jemaat diarsipkan/dianonimkan/dihapus. Tautan sambung sekali pakai 7 hari; pemakaian atomik; membukanya tidak memakainya (cegah pratinjau/prefetch). Token ada di path URL (diperlukan untuk dikirim lewat WhatsApp): halaman `noindex`, Referrer-Policy `strict-origin-when-cross-origin`, dan tautan hangus setelah dipakai; token tidak di-log/diaudit. Aksi `/saya` hanya menyentuh data pemilik perangkat. Pengingat jadwal memakai tabel `device_push` terpisah (endpoint dari push service dikenal saja, dibuang saat perangkat dicabut); isi notifikasi hanya nama peran, tanpa nama orang. Tanpa dependensi baru.

**Push v1 (publik, D-46):** langganan hanya endpoint + kunci + topik (tanpa nama/akun); endpoint https ke FCM/Mozilla/Windows/Apple saja (cegah SSRF lewat endpoint buatan); throttle per cabang tanpa menyimpan IP; topik dibatasi `renungan`/`pengumuman` (DB + zod), tidak ada topik persembahan; jam tenang 21.00–05.00 WIB; satu kiriman per item (`push_dispatches`); isi notifikasi & endpoint tidak di-log. Service worker hanya menyimpan 7 halaman publik non-personal (daftar putih jalur persis; D-76, spec §4.10) dan tidak pernah menyentuh `/admin`, `/saya`, `/tautan`, status pengajuan, `/api`, `/media`; salinan >7 hari dibuang. Sisa risiko: warta publik (petugas/ulang tahun dengan persetujuan) di perangkat yang pernah membukanya tetap terbaca offline sampai perangkat itu online lagi atau salinan lewat 7 hari, sehingga penarikan persetujuan tak seketika di salinan lama. Cron `/api/cron/harian` hanya dengan `Authorization: Bearer CRON_SECRET` (perbandingan waktu-konstan; tanpa rahasia = 503). Dependensi baru `web-push@4` (enkripsi pesan + VAPID); tanpa skrip install; CSP tidak dilonggarkan.

**Persembahan:** isi QR ditempel sebagai teks (tanpa unggah gambar, D-59) → server memeriksa CRC/EMV dan menampilkan nama merchant + NMID; perubahan perlu admin kedua; pemberitahuan ke admin lain lewat notifikasi internal (10b) plus lencana di menu; audit. Tidak ada push/pengingat persembahan; ringkasan keuangan publik hanya agregat (tanpa data per orang), diterbitkan dengan `finance.publish` dan dicatat audit.

**Backup:** instant restore Neon Free hanya **6 jam**, jadi bukan satu-satunya backup. Wajib: ekspor berkala terenkripsi (`pg_dump`/ekspor aplikasi, minimal mingguan) disimpan di luar Neon + panduan restore. Cache publik tidak pernah memuat data pribadi (T3).

## 5. Framework (Next.js / React)

- 2026 penuh rilis keamanan Next.js, beberapa kritis (**sebagian ringkasan ini belum diverifikasi ke sumber primer**, lihat progress Known issues): RCE lewat AVIF image optimization (Agu, fix 16.3.3), **RCE di `ImageResponse` `next/og`** (22 Sep, CVE-2026-94545, fix 16.3.6), SSRF Image Optimization via `remotePatterns` (30 Sep, fix 16.3.8), endpoint MCP `next dev` yang bisa dibaca situs lain (fix 16.3.8), RCE SVG image optimization + kebocoran cache `use cache` (Okt–Nov, fix **16.4.5**).
- **Rilis 15 Des 2026 (terverifikasi, nextjs.org):** fix di **16.5.2** (Active LTS) dan 15.5.31; 8 advisory (5 High, 3 Medium), a.l. kebocoran kredensial platform lewat redirect Server Action (GHSA-4f2j-f7g9-g3gf), DoS HEAD pada Route Handler streaming, DoS Image Optimization (TIFF/PNG), XSS lewat prefetch Link lintas origin, bypass otorisasi middleware lewat parameter query ganda. → Jangan mengandalkan middleware/proxy sebagai satu-satunya otorisasi; `can()` tetap di setiap Server Action/query.
- **Aturan:** pakai patch 16.x terbaru (minimal **16.5.2** per 16 Des 2026); patch kritis maksimal 48 jam sejak advisory.
- Relevan langsung: warta 9:16 memakai `next/og` → jangan pernah memasukkan SVG/HTML mentah dari input user ke `ImageResponse`; hanya teks yang sudah divalidasi.
- `images.remotePatterns` hanya ke domain penyimpanan file milik sendiri; jangan izinkan host yang DNS-nya bukan milik kita; SVG tidak dioptimasi.
- `next dev` hanya di localhost; jangan biarkan dev server menyala sambil browsing situs tak dikenal.

## 6. Supply chain

- Konteks 2026: rangkaian worm npm (Shai-Hulud & turunannya, ChainDrop, Miasma, CanisterWorm) mencuri token npm/GitHub dan menerbitkan ulang paket; satu akun terkompromi menerbitkan 637 versi berbahaya dalam 39 menit (19 Mei 2026). Pipeline GitHub Actions (TanStack, Trivy) juga dibobol.
- **pnpm 12 (D-17):** `minimumReleaseAge` (default 1440 menit) — kita set **4320 (3 hari)** di `pnpm-workspace.yaml`. `allowBuilds` eksplisit; build script dependency lain ditolak. `pnpm install --frozen-lockfile` di CI. `pnpm audit --audit-level=high --prod` di CI.
- **Dependabot:** `cooldown` (default 7 hari, major 14, minor 7, patch 3). Security update tetap langsung (melewati cooldown). **Jangan** pakai grup `patterns: ["*"]` — wildcard membuat cooldown terlewati; kelompokkan per nama/tipe dependency.
- **GitHub Actions:** semua action dipin **commit SHA penuh** (+ komentar versi), di-update Dependabot; `permissions: contents: read` default; `persist-credentials: false`; **tidak memakai `pull_request_target`**; tidak menginterpolasi `${{ github.* }}` langsung ke `run:`; zizmor memeriksa workflow; CodeQL mingguan; dependency review memblokir PR dengan kerentanan high+.
- **Dev-dependency tes:** `@electric-sql/pglite` (Apache-2.0, Postgres WASM di memori) dan `kysely`; hanya dipakai di tes, tidak masuk bundel aplikasi, tidak membuka jaringan atau memakai data jemaat.
- **Akun:** 2FA wajib di GitHub/npm/Neon/Vercel; tidak ada token npm publish di repo.

## 7. Checklist PDP (fitur yang harus ada sebelum v1.0)

- [x] Halaman Kebijakan Privasi `/privasi` (template ID, nama gereja otomatis, masa simpan dari konstanta kode, tautan di footer semua halaman)
- [x] Catatan persetujuan per tujuan + penarikan (D-35; pemakaian sebagai filter publik menyusul)
- [x] Persetujuan orang tua/wali untuk data anak (D-35: wali harus tertaut di family tree)
- [x] Ekspor & hapus/anonimkan data satu jemaat (D-37)
- [x] Audit log data jemaat, keuangan, QRIS/rekening, MFA, retensi (ditinjau 8c: semua aksi pengurus mencatat audit). Peran (`user_roles`) kini diubah lewat `/admin/peran` (D-69) dan terjejak `role.granted`/`role.revoked`
- [x] MFA (TOTP) tersedia di `/admin/keamanan` (QR + kode cadangan, konfirmasi kode, matikan dengan kata sandi; audit `auth.mfa_enabled/disabled`) + pengingat & lencana untuk Admin Gereja/Bendahara di dasbor (dianjurkan, tidak wajib)
- [x] Panduan backup & restore (ekspor di luar Neon; restore Neon hanya 6 jam): `install.md` §5
- [x] Template notifikasi insiden (selaras PP 33/2026): `incident.md`
- [x] Pengaturan retensi per cabang `/admin/retensi` (`user.manage`; batas atas 12 bln/365 hari, hanya bisa mempersingkat; berlaku untuk data baru; tertera di `/privasi`). Hapus otomatis oleh cron harian dicatat `retention.purged` (hanya jumlah)
- [x] Checklist pendaftaran PSE di panduan instalasi: `install.md` §6

## 8. Temuan & pengecualian

| ID | Tanggal | Temuan / pengecualian CSP | Status |
|---|---|---|---|
| F-01 | 2026-12-16 | **Pelonggaran CSP:** halaman publik memakai `script-src 'unsafe-inline'` dan `style-src 'unsafe-inline'`, karena nonce per-permintaan memaksa render dinamis dan menggugurkan cache (D-18). Mitigasi: halaman publik tidak memuat data pribadi/sesi; tidak ada render HTML mentah dari input pengguna (satu-satunya `dangerouslySetInnerHTML`: JSON-LD statis landing, `<` di-escape); `object-src 'none'`, `frame-ancestors 'none'`. `/admin` tetap bernonce. Tinjau SRI (`experimental.sri`) untuk menghapus `unsafe-inline`. | Terbuka |
| F-02 | 2026-12-16 | `minimumReleaseAgeExclude` untuk `next@16.5.2` dan paket `@next/*` terkait, agar patch keamanan 15 Des 2026 tidak tertahan 3 hari. | Dicabut saat 16.5.2 > 3 hari |
| F-03 | 2026-12-18 | **Temuan 9k, diperbaiki:** CSP bernonce + `strict-dynamic` memblokir `<script src>` tanpa nonce dari shell PPR statis (`cacheComponents`; panduan Next: PPR tak cocok dengan nonce), sehingga `/admin` tidak ter-hydrate di build produksi. Perbaikan: `adminCsp` memakai `'self'` + nonce + hash skrip inline statis shell (`requestAnimationFrame…`, hash konstan), tanpa `strict-dynamic`; tetap tanpa `unsafe-inline`/`unsafe-eval`. Konsekuensi: skrip dari origin sendiri diizinkan (bukan hanya yang bernonce). `experimental.sri` dicoba dan **tidak diperlukan**, jadi tidak dipasang. Dijaga `e2e/home.spec.ts` (tanpa pelanggaran CSP + hydration) dan `headers.test.ts`. | Selesai |

## 9. Tindakan owner di GitHub (sekali saat repo dibuat)

- Aktifkan Dependabot alerts + security updates, secret scanning + push protection, private vulnerability reporting.
- Branch protection `main`: wajib PR, CI hijau (verify, CodeQL, dependency review), tanpa force-push.
- Aktifkan kebijakan wajib pin SHA untuk Actions (jika tersedia di pengaturan repo/org).

## Sumber (diakses 16 Des 2026)

OWASP Top 10:2025 (owasp.org, theregister.com, invicti.com); PP 33/2026 (mekari.com 7 Des 2026, siplawfirm.id, RSM Indonesia 18 Sep 2026, katadata.co.id 3 Sep 2026, globallawexperts.com); UU PDP Ps. 4 & 25 (hukumonline.com, wikisource); PP 17/2025 (jdih.komdigi.go.id); PP 71/2019 (katadata.co.id, detik.com); PSE privat (infopublik.id 17 Sep 2026); UU 9/1961 (peraturan.go.id); QRIS palsu kotak amal (jawapos.com, gizmologi.id, 2023); Next.js advisories 2026 (nextjs.org/blog/july-2026-security-release, centralcsp.com, turbostarter.dev, safeguard.sh, oligamy.com); supply chain npm 2026 (unit42.paloaltonetworks.com, techradar.com, securityweek.com, dev.to); Dependabot cooldown & pnpm minimumReleaseAge (github.blog changelog 2025-07-01, dev.classmethod.jp, socket.dev, gist mcollina); GitHub Actions hardening (github.blog changelog 2026-06-18, wiz.io, socket.dev, aikido.dev, OWASP GitHub Actions Cheat Sheet).
