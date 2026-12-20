# Panduan pasang Lit Light

> Pemilik topik: memasang, menjalankan, mencadangkan, dan memulihkan satu instalasi gereja. Untuk pengurus gereja atau relawan yang membantu; langkah dengan terminal ditandai. Keamanan dan kewajiban PDP: [`security.md`](security.md). Bila terjadi kebocoran data: [`incident.md`](incident.md).

Kebutuhan: akun GitHub, Vercel, dan Neon (paket gratis cukup untuk gereja kecil), dan satu komputer dengan Node (versi di `.nvmrc`) dan pnpm 12 untuk langkah 3. **Aktifkan verifikasi dua langkah di ketiga akun itu** sebelum mulai.

## 1. Database (Neon)

1. Buat project Neon, region **aws-ap-southeast-1** (Singapura).
2. Salin *connection string* (pilih yang *pooled*). Inilah `DATABASE_URL`. Perlakukan seperti kata sandi.

## 2. Aplikasi (Vercel)

1. *Fork* repositori ini di GitHub, lalu impor ke Vercel.
2. Isi *Environment Variables* (jangan pernah memasukkannya ke Git):

| Nama | Isi |
|---|---|
| `USE_MOCK_DATA` | `false` |
| `DATABASE_URL` | dari langkah 1 |
| `BETTER_AUTH_SECRET` | acak ≥ 32 karakter (`openssl rand -base64 32`). **Simpan di pengelola kata sandi:** bila hilang, semua sesi dan MFA tidak bisa dipakai lagi |
| `NEXT_PUBLIC_APP_URL` | alamat situs, mis. `https://gereja.example` |
| `BLOB_READ_WRITE_TOKEN` | token store Vercel Blob (buat store **private**); tanpa ini logo/foto tidak bisa diunggah |
| `CRON_SECRET` | acak ≥ 32 karakter; Vercel mengirimnya otomatis ke pekerjaan harian |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | opsional, untuk notifikasi jemaat **dan** push ke perangkat pengurus (tanpa ini daftar notifikasi pengurus di `/admin/notifikasi` tetap bekerja) (`pnpm exec web-push generate-vapid-keys`); kunci publik dan privat diisi bersama |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | opsional, masuk dengan Google; keduanya diisi bersama, redirect `<NEXT_PUBLIC_APP_URL>/api/auth/callback/google` |

3. `vercel.json` sudah menjadwalkan `/api/cron/harian` pukul 05.00 WIB (22.00 UTC): menghapus data yang lewat masa simpan dan mengirim renungan pagi, pengingat jadwal, dan notifikasi "belum konfirmasi" ke pengurus penjadwalan. Tiap 3 hari ikut membersihkan gambar yang tak dipakai (ditandai dulu, dihapus 3 hari kemudian; unduh cadangan di `/admin/media-bersih`).

## 3. Isi database (terminal, sekali)

```bash
pnpm install --frozen-lockfile
```

Buat `.env.local` berisi `USE_MOCK_DATA=false` dan `DATABASE_URL` yang sama, lalu:

```bash
pnpm db:migrate
```

```bash
pnpm db:init --gereja "Nama Gereja" --nama "Nama Admin" --email admin@gereja.example
```

`db:init` membuat satu gereja, satu cabang ("Pusat"), dan satu Admin Gereja. Perintah ini **menolak berjalan** bila database sudah berisi gereja, jadi tidak bisa menimpa data. Kata sandi sementara tampil sekali di layar: simpan; Admin diminta menggantinya saat masuk pertama. **Jangan** pakai `pnpm db:seed` di database asli; itu data demo fiktif.

## 4. Pertama kali masuk

1. Buka `/admin/masuk`, masuk dengan email dan kata sandi sementara, lalu buat kata sandi baru saat diminta (min. 8 karakter).
2. Buka **Keamanan akun** (`/admin/keamanan`) dan aktifkan MFA; simpan kode cadangan di tempat aman.
3. Buka **Masa simpan data** (`/admin/retensi`) dan sesuaikan bila ingin lebih singkat. Teks di `/privasi` mengikutinya.
4. Buat akun pengurus lain di **Akun pengurus** (`/admin/pengurus`): beri nama pengguna, salin sandi sementara yang tampil sekali dan berikan langsung ke orangnya, lalu beri perannya di **Peran pengurus**. Lupa sandi: Admin Gereja menekan **Reset sandi** di layar yang sama.
5. Dua Admin Gereja dianjurkan: perubahan rekening dan QRIS persembahan butuh persetujuan admin kedua, dan keduanya bisa saling mereset.

**Admin Gereja terakhir lupa kata sandi** (tak ada admin lain yang bisa mereset): dari komputer yang punya `DATABASE_URL`, jalankan:

```bash
pnpm db:reset-admin
```

Bila ada beberapa Admin Gereja, tambahkan `--pengguna <nama pengguna atau email>`. Perintah memberi kata sandi sementara baru (tampil sekali), mengaktifkan akunnya bila nonaktif, mengakhiri semua sesinya, dan mencatatnya di audit. Hanya akun pemegang Admin Gereja yang bisa direset.

## 5. Cadangan dan pemulihan

Pemulihan instan Neon paket gratis hanya mencakup **6 jam terakhir**, jadi bukan cadangan. Buat cadangan sendiri **minimal seminggu sekali**, simpan di luar Neon.

Cadangan (terminal; perlu klien Postgres 16 ke atas):

```bash
pg_dump "$DATABASE_URL" --no-owner -Fc -f lit-light-$(date +%F).dump
```

File ini berisi data jemaat. **Enkripsi sebelum disimpan** (contoh dengan `age`; boleh alat lain yang setara):

```bash
age -p -o lit-light-$(date +%F).dump.age lit-light-$(date +%F).dump && rm lit-light-$(date +%F).dump
```

Simpan hasilnya di dua tempat berbeda (mis. penyimpanan pribadi pengurus dan hard disk gereja), simpan 8 minggu terakhir, dan simpan frasa sandinya terpisah dari berkasnya.

Pemulihan (ke database **baru** supaya yang lama tidak tertimpa):

1. Buat branch/project Neon baru, salin *connection string*-nya sebagai `URL_BARU`.
2. Dekripsi, lalu muat:

```bash
age -d -o pulih.dump lit-light-2027-01-03.dump.age
```

```bash
pg_restore --no-owner -d "$URL_BARU" pulih.dump
```

3. Ganti `DATABASE_URL` di Vercel ke `URL_BARU`, *redeploy*, lalu cek `/admin/masuk` dan satu halaman data. `BETTER_AUTH_SECRET` harus **sama** dengan sebelumnya.
4. Hapus `pulih.dump` setelah selesai.

**Latih pemulihannya** setiap 3 bulan di database percobaan. Cadangan yang tak pernah dicoba belum bisa dianggap cadangan.

## 6. Sebelum situs dibuka untuk jemaat

- [ ] MFA aktif untuk Admin Gereja dan Bendahara
- [ ] `/privasi` terbaca benar dan masa simpan sesuai keputusan gereja
- [ ] Rekening/QRIS dicek dua orang, nama penerima sama dengan nama gereja
- [ ] Satu kali cadangan dan satu kali latihan pemulihan berhasil
- [ ] Cron harian terjadwal (Vercel → Cron Jobs) dan `CRON_SECRET` terisi
- [ ] Pengurus tahu isi [`incident.md`](incident.md) dan siapa yang dihubungi saat ada insiden
- [ ] **Pendaftaran PSE:** periksa apakah instalasi gereja Anda termasuk Penyelenggara Sistem Elektronik lingkup privat yang wajib terdaftar (Permenkominfo 5/2020, PP 71/2019), melalui sumber resmi Komdigi. Dokumen ini bukan nasihat hukum; tiap gereja menilai sendiri atau bertanya ke sinode/penasihat hukum.
- [ ] Bila ada data anak, persetujuan orang tua/wali tertaut di pohon keluarga (aturan PP 33/2026 berlaku efektif 16 Jan 2027)

## 7. Pembaruan

Perbarui dari upstream, lihat daftar perubahan, jalankan `pnpm db:migrate` bila ada migrasi baru, lalu *redeploy*. Pasang patch keamanan Next.js dan dependensi segera setelah terbit (lihat [`security.md`](security.md)).

## 8. Situs promo (mode landing)

`LANDING_ONLY=true` mengubah satu deployment menjadi hanya landing page promo (`docs/landing.md`): tanpa `DATABASE_URL` (isi `USE_MOCK_DATA=true`); `NEXT_PUBLIC_APP_URL` = alamat domain promo (canonical, OG, sitemap); `BETTER_AUTH_SECRET` hanya perlu ada saat **build** (string apa saja ≥32 huruf, tidak dipakai saat jalan) karena `next build` tetap meng-prerender rute aplikasi; semua rute lain 404 kecuali berkas statis (ikon, manifest, `sw.js`, robots, sitemap) (halaman papan "404", status HTTP 404 sungguhan). Samakan nilainya saat **build dan jalan**; jangan pasang `vercel.json` cron di deployment ini (rute cron 404). Topologi yang disarankan dari satu repo: (1) promo `LANDING_ONLY=true`, (2) demo `USE_MOCK_DATA=true` (data fiktif; sebaiknya `noindex`, belum ada mekanismenya di kode: atur header `X-Robots-Tag` di hosting), (3) gereja nyata dengan Postgres.

Tangkapan layar landing dibuat ulang bila UI berubah: jalankan server mode aplikasi (`LANDING_ONLY=false USE_MOCK_DATA=true pnpm exec next start -p 3100`), lalu `node scripts/landing-shots.ts http://localhost:3100` (keluaran `public/landing/*.webp`).

## 9. Demo publik yang di-reset otomatis

Deployment demo ketiga (database Neon **khusus demo**, branch terpisah dari data asli): isi `USE_MOCK_DATA=false`, `DEMO_MODE=true`, `CRON_SECRET`, `DATABASE_URL` milik demo. Jalankan `pnpm db:migrate`, lalu `pnpm db:seed --full` sekali di database kosong (data lengkap semua modul: ±40 jemaat dan keluarga, acara, renungan, khotbah, warta, penatalayanan, pengajuan layanan, keuangan 6 bulan, persembahan + QRIS contoh, halaman, tamu, doa, audit; akun `admin`, `sekretaris`, `bendahara`, `gembala` dengan satu sandi demo). `vercel.json` memanggil `/api/cron/demo-reset` pukul 03.00 WIB tiap 3 hari (tanggal 1, 4, 7, … tiap bulan; di pergantian bulan jedanya bisa lebih pendek): dalam **satu transaksi** semua tabel dikosongkan (kecuali `schema_migrations`) lalu diisi ulang, jadi demo tidak pernah kosong dan gagal di tengah = data lama utuh. Tiga pagar: `DEMO_MODE=true`, `CRON_SECRET` cocok, bukan mode mock; di deployment tanpa `DEMO_MODE` rute menjawab 403. **Jangan pernah mengisi `DEMO_MODE=true` di deployment berdata asli.** `DEMO_MODE=true` juga menampilkan catatan akun demo di halaman masuk (seperti mode mock). Langganan push tidak diisi (endpoint palsu hanya menimbulkan kegagalan kirim) dan foto/logo tidak diisi (butuh berkas nyata).
