# Spec produk — Lit Light

> Pelita kecil untuk gereja kecil (Matius 5:13–16, garam & terang). Versi spec: v1, 16 Des 2026.
> Keputusan final ada di `progress.md` §1. Kewajiban hukum & keamanan ada di `security.md`. Aturan visual/UX ada di `design.md`.

---

## 1. Tujuan

- Membantu **gereja kecil** di Indonesia (puluhan–ratusan jemaat, pengurus non-teknis, dana minim) mengelola jemaat, ibadah, pelayanan, dan komunikasi.
- **Gratis & open source (MIT)**, bisa di-deploy sendiri di Vercel + Neon free plan.
- Bisa dioperasikan **orang tua / orang awam**.
- **Data minimum:** tanpa NIK/KK/KTP.
- Satu instalasi = **satu gereja, banyak cabang**.

---

## 2. Model akses

Jemaat **tidak login**. Pengurus login.

| Lapis | Siapa | Isi |
|---|---|---|
| **Publik** | siapa saja | Halaman situs, jadwal ibadah & kalender, renungan, warta terbit, pengumuman, persembahan, form pengajuan layanan |
| **Publik-dengan-izin** | siapa saja, hanya data jemaat yang opt-in | Nama di daftar ulang tahun (tanggal & bulan, tanpa tahun), nama petugas pelayanan |
| **Pengurus** | admin/sekretariat/bendahara/gembala, dibatasi per cabang | Data jemaat lengkap, keluarga & family tree, kunjungan, pengajuan masuk, keuangan |

- **Slug cabang** (`/c/<cabang>`) boleh sebagai jalan pintas, tapi isinya hanya lapis Publik & Publik-dengan-izin. Tidak ada slug rahasia untuk data privat.
- **Menautkan perangkat jemaat (tanpa password):**
  1. Pengurus klik "Kirim tautan" di data jemaat → membuka `wa.me` berisi tautan sekali pakai (berlaku 7 hari).
  2. Jemaat membuka tautan di HP → PWA menyimpan token perangkat → push personal aktif (jadwal pelayanan, ulang tahun keluarga, status pengajuan).
  3. Dari perangkat itu jemaat bisa konfirmasi/tolak jadwal, mengisi tanggal berhalangan, dan minta tukar petugas.
  4. Pengurus bisa mencabut perangkat kapan saja.

### 2a. Peran & izin pengurus
Peran dan izin ditetapkan di kode (`src/lib/auth/permissions.ts`), bukan tabel: mengubah hak akses = perubahan yang direview dan dites. Grant disimpan di `user_roles(user_id, role, branch_id)`: **Admin Gereja** lintas cabang (`branch_id` kosong), peran lain wajib terikat **satu cabang** (dijaga constraint DB). Boleh punya beberapa grant. Konten milik seluruh gereja (`branch_id` kosong) hanya bisa diubah Admin Gereja. Izin yang tidak tertulis = ditolak.

| Izin | Admin Gereja | Sekretaris | Bendahara | Gembala |
|---|:-:|:-:|:-:|:-:|
| `member.read` | ✔ | ✔ | | ✔ |
| `member.write` | ✔ | ✔ | | |
| `member.export` | ✔ | | | |
| `page.edit` | ✔ | ✔ | | ✔ |
| `page.publish` | ✔ | ✔ | | |
| `announcement.write` | ✔ | ✔ | | ✔ |
| `service_request.manage` | ✔ | ✔ | | ✔ |
| `schedule.manage` | ✔ | ✔ | | |
| `giving.edit` (ajukan perubahan QRIS/rekening) | ✔ | | ✔ | |
| `giving.approve` (admin kedua, maker-checker) | ✔ | | | |
| `finance.read` / `finance.write` | ✔ | | ✔ | |
| `user.manage`, `audit.read` | ✔ | | | |

Bendahara tidak melihat data jemaat (data minimum). Peran dan matriks ini usulan awal; ubah di `permissions.ts` beserta tesnya.

---

## 3. Multi cabang

- `churches` (1 baris) → `branches` (cabang/pos/wilayah).
- `members` global (satu orang satu baris) + `member_branches` (M:N): status (jemaat tetap, simpatisan, melayani, pindahan), `is_primary`, tanggal masuk/keluar.
- Konten (halaman, jadwal, warta, pengumuman, kalender, keuangan, petugas) punya `branch_id`; `NULL` = berlaku untuk semua cabang.
- Role pengurus dibatasi per cabang (`user_roles.branch_id`); Admin Gereja = semua cabang.
- Laporan per cabang atau gabungan; jemaat di dua cabang dihitung sekali di laporan gabungan.

---

## 4. Modul

### 4.1 Susun Halaman (page builder)
Homepage dan halaman bebas disusun dari **blok**. Berbeda dengan iris (section tetap, hanya diurutkan/dinyalakan): di Lit Light blok bisa dipakai berkali-kali, di halaman mana saja, termasuk homepage per cabang. Aturan UX "orang tua bisa" ada di `design.md` §5.

**Katalog blok v1**
| Kelompok | Blok |
|---|---|
| Pembuka | Sambutan (judul, sub-judul, foto/video latar, 1–2 tombol) |
| Teks & media | Teks · Gambar + teks · Galeri · Video YouTube · Kutipan ayat (referensi + kutipan pendek + atribusi) |
| Dinamis | Jadwal ibadah terdekat · Kalender bulan ini · Renungan hari ini · Warta terbaru · Pengumuman aktif · Ulang tahun minggu ini (opt-in) · Petugas minggu ini (opt-in) · Daftar cabang + peta · Persembahan |
| Ajakan | Tombol WhatsApp · Form pengajuan layanan · Langganan notifikasi · "Tambahkan ke layar utama" |
| Lainnya | Pelayan/gembala · Tanya-jawab · Pembatas · Kontak & jam kantor |

**Teknis**
- Registry: `src/blocks/<nama>/` berisi `schema.ts` (zod: isian, default, varian, `schemaVersion`), `Render.tsx` (Server Component), `Editor.tsx`, `preview.png`, label Bahasa Indonesia. Menambah blok tidak menyentuh inti.
- Data: `pages(id, branch_id, slug, title, template, status, published_version_id, seo jsonb)` + `page_versions(id, page_id, blocks jsonb, created_by, created_at)`. Blok = `{id, type, variant, props, hidden}`, divalidasi schema saat simpan; migrasi per blok saat `schemaVersion` naik.
- Blok dinamis hanya menyimpan parameter (cabang, jumlah item); data di-query saat render, cache di-revalidate saat data berubah.
- Route: `/` (gereja), `/c/<cabang>` (homepage cabang, bisa mewarisi homepage utama), `/<slug>` (halaman bebas).
- Menu navigasi: urutkan, sub-menu 1 tingkat, menawarkan halaman yang baru terbit.
- Permission: `page.edit` (draf) dan `page.publish`, bisa per cabang.
- Tema/palet: dipilih per gereja, bisa di-override per cabang (`design.md` §2).

### 4.2 Jemaat & rumah tangga
- Data: nama lengkap, panggilan, jenis kelamin, tanggal lahir (`birth_day`, `birth_month`, `birth_year` nullable), no. WA (opsional), status hidup/meninggal, tanggal baptis/sidi/nikah (opsional), foto (opsional).
- Alamat di level **rumah tangga** (`households`) untuk kunjungan.
- **Tanpa NIK/KK/KTP, tanpa scan dokumen.**
- Persetujuan per tujuan (`consents`): tampil di warta/publik, ulang tahun publik, foto, kontak. Dicatat siapa, kapan, dan caranya (lisan/form/kertas); bisa ditarik. Untuk anak: dari orang tua/wali yang tertaut (`security.md` §4).
- Import/export CSV/Excel.

### 4.3 Family tree
- Model graf: `relationships(person_a, person_b, type)` dengan `parent_of` (kandung/angkat/tiri/wali) dan `spouse_of` (tanggal nikah, status menikah/cerai/janda-duda).
- Rumah tangga terpisah dari relasi darah: pindah rumah tidak merusak silsilah.
- Turunan via recursive CTE: ayah/ibu, anak, cucu, saudara, mertua, ipar.
- Tampilan (pengurus saja): kartu "Ayah: A · Ibu: B · Pasangan: C · Anak: D, E" + pohon 3 generasi.
- Laporan: rekap per keluarga; anak belum diserahkan/dibaptis (sesuai jenis layanan gereja); anak masuk usia katekisasi/sidi; ulang tahun pernikahan bulan ini; lansia 70+ untuk kunjungan; jemaat per cabang/wilayah; pertumbuhan (lahir, baptis, pindah masuk/keluar, meninggal).
- Orang yang bukan jemaat (mis. pasangan beda gereja) cukup nama.

### 4.4 Pengajuan layanan (tanpa login)
- Jenis layanan dikonfigurasi admin: nama, deskripsi, lead time minimum, checklist syarat, pertanyaan form, cabang, penanggung jawab. Seed contoh: Penyerahan Anak, Baptis Anak, Baptis Dewasa, Sidi/Katekisasi, Pemberkatan Nikah, Atestasi, Kunjungan/Doa, Kedukaan.
- Form publik: pemohon + no. WA, detail, pernyataan persetujuan (dari orang tua/wali untuk data anak), anti-spam.
- Status: `Diajukan → Diverifikasi → Dijadwalkan → Selesai / Ditolak`, catatan internal, pengingat lead time.
- Selesai → otomatis update data jemaat (anak masuk family tree, tanggal baptis/nikah). Opsional cetak surat/piagam.
- Nikah: dokumen fisik (KTP, KK, N1–N4, surat baptis/sidi) hanya dicentang ✔/✘, **tidak diunggah**; opsi pengumuman nikah di warta.

### 4.5 Kalender & penatalayanan
- **Kalender:** acara berulang (RRULE) + pengecualian + acara khusus; tampilan bulan/minggu/agenda; filter cabang; langganan `.ics` tanpa login.
- **Penatalayanan:**
  - Peran per jenis ibadah (WL, Singer, LCD/Multimedia, Kolektan, Pembaca Ayat, Pendoa Syafaat, Penerima Tamu, Pemain Musik, Pemimpin Doa, …) + jumlah orang.
  - Tim/pool per peran.
  - Generator jadwal bulanan: rotasi adil, hormati tanggal berhalangan, batas X kali/bulan, cegah bentrok jam, opsi satu rumah tangga bertugas bersama.
  - Konfirmasi/tolak/tukar via perangkat tertaut; tukar disetujui pengurus.
  - Push H-3 & H-1; rekap "belum konfirmasi" untuk koordinator.
  - Output publik (sesuai persetujuan) + otomatis ke warta.

### 4.6 Renungan, pengumuman, pokok doa
- Renungan: judul, tanggal tayang, referensi ayat + kutipan pendek + atribusi, isi, penulis, gambar; publish terjadwal; push pagi (default 05.00).
- Pengumuman: periode tampil, cabang, tampil di situs/warta, push opsional.
- Pokok doa: daftar mingguan, masuk warta.

### 4.7 Persembahan
- `/persembahan` per cabang: QRIS (gambar), rekening (bank, no., atas nama), keterangan per jenis, tombol salin & unduh.
- Anti-tukar QRIS: server membaca isi QR dan menampilkan nama merchant + NMID untuk dicocokkan; halaman publik menulis "Pastikan penerima: <nama>"; perubahan butuh persetujuan admin kedua + notifikasi ke semua admin + audit; tampil "terakhir diubah".
- Bukan payment gateway: tidak memproses pembayaran, tidak menyimpan data finansial jemaat.

### 4.8 Warta mingguan
- Warta = susunan blok (`bulletins` + `bulletin_blocks`). Blok otomatis (jadwal ibadah, petugas, ulang tahun opt-in, pengumuman, pokok doa, ringkasan kas opsional, persembahan, pengumuman nikah) diisi saat dibuat dan **di-snapshot saat terbit**. Blok manual: renungan, teks, gambar.
- Output: web mobile-first, cetak A5/A4, gambar story 9:16 per halaman (PNG 1080×1920), share WA.
- Struktur acuan (Warta GBT Banyumas, 13 Des 2026, 8 halaman): cover + judul renungan → renungan → pokok doa → jadwal ibadah rutin → penata layanan → ulang tahun & pengumuman → penutup (jadwal singkat + sosmed).

### 4.9 Keuangan sederhana
- Kategori bebas (masuk/keluar), transaksi (tanggal, kategori, nominal, keterangan, bukti opsional), laporan bulanan (saldo awal/akhir, per kategori), export CSV, tutup buku bulanan, audit log.
- Per cabang + konsolidasi. Persembahan per jemaat **tidak dicatat** secara default (bisa dinyalakan, hanya role bendahara).

### 4.10 Notifikasi (PWA push)
| Topik | Target | Default |
|---|---|---|
| Renungan harian | perangkat yang berlangganan | pagi |
| Pengumuman penting | per cabang | saat terbit |
| Warta terbit | per cabang | Sabtu sore |
| Jadwal pelayanan saya | perangkat tertaut | H-3, H-1 |
| Ulang tahun keluarga | perangkat tertaut | pagi hari H |
| Status pengajuan | perangkat pemohon | saat berubah |
| Pengurus: pengajuan baru, belum konfirmasi, perubahan QRIS | admin | real-time |

Web Push + VAPID; jam tenang 21.00–05.00; pengiriman terjadwal via cron.

---

## 5. Stack

| Area | Pilihan |
|---|---|
| App | Next.js 16 App Router, TypeScript strict, Server Components + Server Actions |
| DB | Neon Postgres `aws-ap-southeast-1` (database saja), `@neondatabase/serverless`, migrasi SQL bernomor, tanpa ORM. Otorisasi di layer server (`can()`), RLS sebagai lapisan kedua |
| Auth pengurus | Better Auth self-managed di Next.js (tabel di Postgres Neon): email+password (tanpa sign-up publik)/Google, magic link setelah ada penyedia email; MFA (TOTP) sangat dianjurkan untuk role sensitif, tidak wajib (D-15, D-16) |
| File | `src/lib/storage`, antarmuka S3-compatible (D-19; penyedia belum final) |
| Jobs | Vercel Cron/Schedules atau penjadwal luar memanggil endpoint ber-secret (D-19) |
| PWA | manifest, service worker (offline: jadwal, warta & renungan terakhir), Web Push |
| UI | Tailwind v4 + design tokens, react-hook-form + zod |
| Gambar warta | satori / `next/og` |
| Kalender | rrule + iCal |
| i18n | next-intl, default `id` |
| Test | Vitest (≥90%), Playwright |
| Paket | pnpm 12, Node 26 (`.nvmrc`) |
| Deploy | Vercel (atau host Node lain) + Neon free plan |

### 5-mock. Mode demo
`USE_MOCK_DATA=true` menjalankan seluruh aplikasi dengan data fiktif di memori (auth + profil gereja), untuk presentasi tanpa database; `false` memakai Postgres. Detail: `progress.md` D-21, risiko: `security.md` §4.

### 5a. Kinerja & cache ("wus-wus")
Anggaran (diukur di HP Android kelas menengah, 4G): beranda publik **LCP ≤ 2,0 s**, interaksi ≤ 200 ms, JS halaman publik ≤ 150 KB gzip; daftar jemaat tampil ≤ 1 s untuk 1.000 baris (paginasi 50).
- **Halaman publik** (beranda, `/c/<cabang>`, halaman bebas, warta, renungan, kalender, persembahan): dirender dari cache dan **di-revalidate per tag** (`page:<id>`, `branch:<id>`, `bulletin:<id>`, …) saat konten terbit/berubah; tidak menyentuh DB saat dibaca, jadi tidak terpengaruh cold start Neon. Blok dinamis (jadwal terdekat, ulang tahun) memakai tag data masing-masing + revalidate terjadwal pada pergantian hari. Cara memakai cache Next.js 16: baca `node_modules/next/dist/docs/` dulu.
- **Daftar jemaat & halaman pengurus:** dinamis (per pengguna), **tanpa cache bersama**. Cepat lewat paginasi keyset, indeks (nama, cabang, status), pencarian di server, `Suspense` + skeleton, prefetch tautan, dan query ramping (hanya kolom yang ditampilkan). Hanya cache per-permintaan; tidak pernah cache lintas pengguna untuk data pribadi (`security.md` T3).
- **Aset:** gambar dikompres/diubah ukuran saat unggah, `next/image` dengan ukuran tetap, font via `next/font`, service worker menyimpan halaman terakhir untuk akses ulang instan (§4.10 PWA).
- **Pola Next.js 16 (Cache Components, aktif sejak scaffold):** halaman publik = komponen/fungsi `'use cache'` + `cacheTag(...)`, dibuang dengan `revalidateTag` di Server Action publish. Pembacaan sesi/`cookies()` hanya di area pengurus dan di balik `<Suspense>`. Rute `/admin` memakai `export const instant = false` karena CSP bernonce tidak cocok dengan shell statis (`progress.md` D-20). `'use cache: private'` hanya menyimpan di browser — boleh untuk data pengurus, tanpa cache server bersama.
- **Pengujian:** anggaran dicek di CI (Lighthouse CI atau setara) begitu beranda ada; regresi melewati anggaran = gagal.

---

## 6. Skema (ringkas)
```
churches, church_settings (theme jsonb), branches (theme_override jsonb)
members, member_branches, households, household_members
relationships (parent_of / spouse_of)
consents (member_id, purpose, granted_by_member_id, method, granted_at, revoked_at)
devices (member_id?, token_hash, linked_at, revoked_at), push_subscriptions (device_id, endpoint, keys, topics[])
service_types, service_requests, service_request_events
calendars, events (rrule, exdates, branch_id), event_overrides
ministry_roles, ministry_teams, team_members, blockouts, schedules, assignments (pending/accepted/declined/swapped)
devotionals, announcements, prayer_items
bulletins, bulletin_blocks
giving_channels (qris/bank, payload, merchant_name, nmid, status), giving_channel_approvals
finance_categories, finance_transactions, finance_periods
users (Better Auth), user_roles (branch_id; peran & izin di kode, §2a), branches, audit_log (append-only)
pages, page_versions (blocks jsonb), menus, media
```

---

## 7. Riset produk (per 16 Des 2026)

- **Kompetitor:**
  | Produk | Model | Catatan |
  |---|---|---|
  | ForJemaat | App Android | Warta, jadwal, petugas, ulang tahun, laporan keuangan; akses pakai kode gereja |
  | MyGereja | SaaS + app | Jemaat, ibadah/event, volunteer, persembahan digital |
  | e-Gereja, gerejaDigital, aplikasigereja.com | SaaS berbayar | Jemaat, keuangan, aset, warta, absensi |
  | Erista | SaaS | Warta via email, relasi keluarga |
  | Planning Center | SaaS (US) | Acuan penjadwalan: tanggal berhalangan, terima/tolak, jadwal satu rumah tangga, tukar petugas |
  | ChurchCRM | OSS PHP/MySQL | People ⊂ Families ⊂ Groups; UI lawas |

  Celah Lit Light: gratis, modern, Indonesia-first, tanpa login jemaat, generator warta, serius soal PDP.
- **Norma gereja:** pernikahan diberkati di gereja lalu dicatat di Disdukcapil; contoh GKJW: laporan tahap 1 ≥3 bulan dan tahap 2 ≥3 minggu sebelum pernikahan, syarat surat baptis/sidi + katekisasi. Penyerahan anak (gereja injili/Pentakosta) vs baptis anak (Lutheran, Presbiterian, Metodis, dll) → jenis layanan harus bisa dikonfigurasi.
- **PWA:** di iOS, push hanya untuk web app yang sudah ditambahkan ke Home Screen (iOS 16.4+), jadi perlu layar onboarding. Pangsa mobile Indonesia Agustus 2026: Android ±77%, iOS ±23%.
- **Neon (dipakai sebagai database saja):** Free plan (neon.com FAQ, 7 Des 2026): 100 CU-jam/project/bulan, scale-to-zero setelah 5 menit idle, storage **1 GB**/project, transfer publik 5 GB/bulan, instant restore hanya 6 jam. Managed Better Auth Neon belum mendukung MFA (roadmap: "coming soon", 9 Nov 2026) → kita memakai Better Auth self-managed (D-15). Cold start setelah idle memengaruhi kecepatan → halaman publik harus ter-cache (§5a).
- **Alkitab:** teks TB © LAI dirilis untuk penggunaan non-profit dengan atribusi LAI; TB-2 juga milik LAI. Jangan bundel teks Alkitab; simpan referensi ayat + kutipan pendek + atribusi + tautan.

**Sumber:** Google Play (ForJemaat, MyGereja), App Store (MyGereja), erista.io, e-gereja.com, gerejadigital.id, wartanasrani.com, help.planningcenter.com, github.com/ChurchCRM/CRM; dokumen GKJW Wlingi, cnnindonesia.com, suara.com (16 Nov 2026), Wikipedia (Child dedication, Infant baptism); mobiloud.com, Apple Developer docs, gs.statcounter.com (Agu 2026); neon.com (FAQ free plan 3 Nov 2026, blog GA 17 Sep 2026, docs regions, changelog 18 Sep 2026); copyright.sabda.org; Warta GBT Banyumas (Canva, 13 Des 2026).
