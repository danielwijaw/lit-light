# Spec produk — Lit Light

> Pelita kecil untuk gereja kecil (Matius 5:13–16, garam & terang). Versi spec: v2, 17 Des 2026 (Minggu Ini, keuangan & persembahan, fitur P1); diselaraskan dengan kode 19 Des 2026. Bagian yang masih rencana ditandai "belum"/"menyusul" beserta fasenya di `progress.md` §2.
> Keputusan final ada di `progress.md` §1. Kewajiban hukum & keamanan ada di `security.md`. Aturan visual/UX ada di `design.md`.

---

## 1. Tujuan

- Membantu **gereja kecil** di Indonesia (puluhan–ratusan jemaat, pengurus non-teknis, dana minim) mengelola jemaat, ibadah, pelayanan, dan komunikasi.
- **Gratis & open source (MIT)**, bisa di-deploy sendiri di Vercel + Neon free plan.
- Bisa dioperasikan **orang tua / orang awam**.
- **Data minimum:** tanpa NIK/KK/KTP.
- Satu instalasi = **satu gereja, banyak cabang**.

**USP:** *isi sekali tiap minggu, gereja langsung punya situs, warta, pesan WA, dan slide pengumuman — rapi dan aman.* Gereja kecil hari ini mengetik ulang hal yang sama di website, PDF warta, grup WA, dan slide proyektor (hasilnya sering tidak sinkron); Lit Light menjadikan pekerjaan mingguan sekretariat sebagai satu sumber (§4.0). Dibandingkan situs WordPress/template: tanpa plugin, konten tersanitasi, dependensi diperbarui otomatis — tidak mudah disusupi spam judi (`security.md` T8).

**Bukan:** marketplace, aplikasi pembayaran, atau media sosial gereja. Persembahan tidak pernah ditonjolkan (§4.7).

**Keberlanjutan:** kode MIT, gratis; dukungan sukarela lewat Trakteer pemilik proyek (README). Tidak ada layanan berbayar dari proyek ini.

---

## 2. Model akses

Jemaat **tidak login**. Pengurus login.

| Lapis | Siapa | Isi |
|---|---|---|
| **Publik** | siapa saja | Beranda "Minggu Ini", halaman situs, jadwal ibadah & kalender, renungan, warta terbit, pengumuman, "Pertama kali datang?", kartu tamu, minta didoakan, form pengajuan layanan, keuangan & persembahan (sesuai pengaturan visibilitas §4.7) |
| **Publik-dengan-izin** | siapa saja, hanya data jemaat yang opt-in | Nama di daftar ulang tahun (tanggal & bulan, tanpa tahun), nama petugas pelayanan |
| **Pengurus** | admin/sekretariat/bendahara/gembala, dibatasi per cabang | Data jemaat lengkap, keluarga & family tree, kunjungan, pengajuan masuk, keuangan |

- **Slug cabang** (`/c/<cabang>`, belum dibuat) boleh sebagai jalan pintas, tapi isinya hanya lapis Publik & Publik-dengan-izin. Tidak ada slug rahasia untuk data privat.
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
| `member.erase` (anonimkan/hapus jemaat) | ✔ | | | |
| `page.edit` | ✔ | ✔ | | ✔ |
| `page.publish` | ✔ | ✔ | | |
| `announcement.write` | ✔ | ✔ | | ✔ |
| `service_request.manage` | ✔ | ✔ | | ✔ |
| `schedule.manage` | ✔ | ✔ | | |
| `guest.manage` (tindak lanjut kartu tamu) | ✔ | ✔ | | ✔ |
| `prayer.read` (baca & tindak lanjut permohonan doa) | ✔ | | | ✔ |
| `giving.edit` (ajukan perubahan QRIS/rekening) | ✔ | | ✔ | |
| `giving.approve` (admin kedua, maker-checker) | ✔ | | | |
| `finance.read` / `finance.write` | ✔ | | ✔ | |
| `finance.publish` (terbitkan ringkasan keuangan publik) | ✔ | | ✔ | |
| `komsel.manage` (kelola daftar komsel) | ✔ | ✔ | | ✔ |
| `user.manage` (peran, profil & sambutan gereja, retensi), `audit.read` | ✔ | | | |

Bendahara tidak melihat data jemaat (data minimum). Peran dan matriks ini usulan awal; ubah di `permissions.ts` beserta tesnya.

`week.publish` (terbitkan Minggu Ini; Admin Gereja, Sekretaris) sudah ada di kode; menyimpan draf memakai `announcement.write`.


---

## 3. Multi cabang

- `churches` (1 baris) → `branches` (cabang/pos/wilayah; nama + alamat + tautan Google Maps opsional, 039). Admin Gereja mengelolanya di `/admin/cabang`; cabang tertua = utama (beranda), sisanya tampil di footer sebagai "Cabang lain" (teks berjalan; dibuka jadi daftar dengan tautan ke Google Maps).
- `members` global (satu orang satu baris) + `member_branches` (M:N): status (jemaat tetap, simpatisan, melayani, pindahan), `is_primary`, tanggal masuk/keluar.
- Konten (halaman, jadwal, warta, pengumuman, kalender, keuangan, petugas) punya `branch_id`; `NULL` = berlaku untuk semua cabang.
- Role pengurus dibatasi per cabang (`user_roles.branch_id`); Admin Gereja = semua cabang.
- Laporan per cabang atau gabungan; jemaat di dua cabang dihitung sekali di laporan gabungan.
- Admin Gereja memilih cabang yang dikelola (cookie berisi id cabang saja); jemaat bisa didaftarkan di cabang lain atau dipindahkan, dengan izin tulis di kedua cabang (progress D-41).

---

## 4. Modul

### 4.0 Minggu Ini (modul inti)
Satu "minggu" (`weeks`, per cabang, Senin–Minggu) adalah sumber tunggal untuk semua yang berubah tiap pekan.

- **Isi** (wizard "Siapkan Minggu" untuk sekretariat, 6 langkah: tema dan firman (nama minggu, ibadah, tema, ayat, pengkhotbah) · lagu · petugas otomatis (D-51) · pengumuman dan kabar · renungan dan pokok doa berupa kartu pengantar ke halaman kelolanya (D-33); nilai terisi dari minggu lalu): tema & ayat + pengkhotbah per ibadah · lagu (nomor buku lagu atau judul, tanpa lirik) · petugas (otomatis dari penatalayanan §4.5) · pengumuman & kabar jemaat (sukacita/dukacita) · renungan harian (opsional, bisa terjadwal) · pokok doa (termasuk permohonan doa yang diizinkan, §4.12).
- **Terbitkan** → empat keluaran dari data yang sama (snapshot, tidak berubah setelah terbit kecuali diterbitkan ulang):
  1. **Beranda "Minggu Ini"** (§4.1) — beranda default gereja/cabang.
  2. **Warta** (§4.8) — web, cetak A5/A4, gambar story 9:16.
  3. **Teks siap tempel ke WhatsApp** — format WA (`*tebal*`, baris rapi), tautan ke warta; tombol "Salin" + "Buka WhatsApp".
  4. **Mode tayang** — slide pengumuman layar penuh untuk proyektor sebelum ibadah (berganti otomatis, bisa dikendalikan dengan panah/klik), memakai tema gereja.
- **Kalender gerejawi:** nama minggu (mis. Minggu Adven IV) dan aksen musim otomatis (`design.md` §2), bisa dimatikan.
- **Template denominasi:** istilah & seed mengikuti pengaturan gereja; default pertama **kharismatik/Pentakosta** (lagu pujian berjudul, komsel, penyerahan anak); template arus utama (KJ/PKJ/NKB bernomor, liturgi, komisi) menyusul dengan data yang sama.
- **Tidak terbit = tetap aman:** bila minggu baru belum diterbitkan, beranda menampilkan jadwal ibadah rutin + "Minggu ini belum diperbarui" untuk pengurus saja (publik tidak melihat label itu).

### 4.1 Beranda & halaman tambahan
- **Beranda default = template "Minggu Ini"** (tidak disusun manual): papan minggu ini (tanggal, nama minggu, tema, ayat, pengkhotbah, jam ibadah, lagu, petunjuk arah, ikut dari rumah) → "Baru pertama kali?" → agenda pekan ini → renungan hari ini (Dengarkan/Bagikan) → kabar jemaat → komsel/gabung pelayanan → footer (alamat & peta, WA kantor, keuangan & persembahan, kebijakan privasi). Pengurus boleh menyembunyikan/mengurutkan bagian, bukan menyusun dari nol. Susunan & aturan UX: `design.md` §5.
- **Halaman tambahan** (Tentang Kami, Sekolah Minggu, Natal, dll) disusun dari **blok** — dipersempit untuk v1 (D-26): tumpukan blok atas-bawah, template halaman, draf/terbit. Editor lengkap (edit di pratinjau, riwayat versi, mode Lengkap, blok dinamis tambahan) di fase belakang.

**Katalog blok v1 (halaman tambahan)**
| Kelompok | Blok |
|---|---|
| Teks & media | Teks · Foto (atas/samping/penuh, deskripsi wajib) · Video YouTube (v1: tautan) · Kutipan ayat (referensi + kutipan pendek + atribusi) |
| Ajakan | Tombol WhatsApp · Kartu tamu |
| Lainnya | Pelayan/gembala · Tanya-jawab · Kontak & jam kantor |

Sembilan blok ini ada di `src/blocks/registry.ts`. **Belum ada:** galeri (foto anak hanya dengan izin, `security.md` §4), blok form pengajuan layanan (pengajuan lewat `/ajukan`). Template halaman: Halaman baru, Tentang Kami, Jadwal & Lokasi, Pelayanan Anak.

Blok dinamis (kalender, warta terbaru, daftar cabang + peta) menyusul; komsel: halaman `/komsel` sudah ada (D-65), blok di beranda dibuat di 9d. **Tidak ada blok persembahan** (§4.7).

**Teknis**
- Registry: `src/blocks/<nama>/` berisi `schema.ts` (zod: isian, default, varian, `schemaVersion`), `Render.tsx` (Server Component), `Editor.tsx`, `preview.png`, label Bahasa Indonesia. Menambah blok tidak menyentuh inti.
- Data: `pages(id, branch_id, slug, title, template, status, published_version_id, seo jsonb)` + `page_versions(id, page_id, blocks jsonb, created_by, created_at)`. Blok = `{id, type, variant, props, hidden}`, divalidasi schema saat simpan; migrasi per blok saat `schemaVersion` naik.
- Blok dinamis hanya menyimpan parameter (cabang, jumlah item); data di-query saat render, cache di-revalidate saat data berubah.
- Route: `/` (gereja), `/<slug>` (halaman bebas). `/c/<cabang>` (homepage cabang) belum dibuat.
- Data kode saat ini (D-32): tabel `pages` dengan `draft`/`published` jsonb; `page_versions` (riwayat) belum ada.
- Menu navigasi: urutkan, sub-menu 1 tingkat, menawarkan halaman yang baru terbit.
- Permission: `page.edit` (draf) dan `page.publish`, bisa per cabang.
- Tema/palet: dipilih per gereja, bisa di-override per cabang (`design.md` §2).

### 4.2 Jemaat & rumah tangga
- Data: nama lengkap, panggilan, jenis kelamin, tanggal lahir (`birth_day`, `birth_month`, `birth_year` nullable), no. WA (opsional), status hidup/meninggal, tanggal baptis/sidi/nikah (opsional). Foto jemaat belum ada (dan tidak boleh lewat unggahan media saat ini, `security.md` §4).
- Alamat di level **rumah tangga** (`households`) untuk kunjungan.
- **Tanpa NIK/KK/KTP, tanpa scan dokumen.**
- Persetujuan per tujuan (`consents`): tampil di warta/publik, ulang tahun publik, foto, kontak. Dicatat siapa, kapan, dan caranya (lisan/form/kertas); bisa ditarik. Untuk anak: dari orang tua/wali yang tertaut (`security.md` §4).
- Import/export CSV (D-36); Excel `.xlsx` langsung belum ada.

### 4.3 Family tree
- Model graf: `relationships(person_a, person_b, type, subtype, married_on)` dengan `parent_of` (kandung/angkat/tiri/wali) dan `spouse_of` (tanggal nikah, status menikah/cerai/janda-duda).
- Rumah tangga terpisah dari relasi darah: pindah rumah tidak merusak silsilah.
- Turunan via recursive CTE: ayah/ibu, anak, cucu, saudara, mertua, ipar.
- Tampilan (pengurus saja): kartu "Ayah: A · Ibu: B · Pasangan: C · Anak: D, E" + pohon 3 generasi.
- Laporan: rekap per keluarga; anak belum diserahkan/dibaptis (sesuai jenis layanan gereja); anak masuk usia katekisasi/sidi; ulang tahun pernikahan bulan ini; lansia 70+ untuk kunjungan; jemaat per cabang/wilayah; pertumbuhan (lahir, baptis, pindah masuk/keluar, meninggal).
- Orang yang bukan jemaat (mis. pasangan beda gereja) cukup nama.

### 4.4 Pengajuan layanan (tanpa login)
- Jenis layanan dikonfigurasi admin: nama, deskripsi, lead time minimum, checklist syarat, pertanyaan form, cabang, penanggung jawab. Seed contoh: Penyerahan Anak, Baptis Anak, Baptis Dewasa, Sidi/Katekisasi, Pemberkatan Nikah, Atestasi, Kunjungan/Doa, Kedukaan.
- Form publik: pemohon + no. WA, detail, pernyataan persetujuan (dari orang tua/wali untuk data anak), anti-spam.
- Status: `Diajukan → Diverifikasi → Dijadwalkan → Selesai / Ditolak`, catatan internal, pengingat lead time.
- Selesai → otomatis update data jemaat: tanggal baptis/sidi/nikah sudah (D-53); **anak masuk family tree (D-73, 11b):** jenis layanan berkategori "anak" (contoh Penyerahan Anak) meminta nama + tanggal lahir anak di form (tanpa kontak anak); setelah status Selesai dan pemohon tertaut ke jemaat (orang tuanya), halaman Pengajuan menampilkan **pratinjau**, lalu satu klik membuat anak (serumah dengan orang tua, status cabang sama) + relasi `parent_of` kandung. Idempoten (nama + tanggal lahir sama dilewati); audit hanya id pengajuan. Jenis lama tidak berubah sampai kategorinya diganti di Atur jenis layanan. Cetak surat/piagam: §4.20.
- Nikah: dokumen fisik (KTP, KK, N1–N4, surat baptis/sidi) hanya dicentang ✔/✘, **tidak diunggah**; opsi pengumuman nikah di warta.

### 4.5 Kalender & penatalayanan
- **Kalender:** v1 (D-31): acara berulang mingguan (RRULE `WEEKLY` di `.ics`, tanpa pustaka `rrule`) + acara sekali; daftar 60 hari ke depan; langganan `.ics` tanpa login. Belum: pengecualian per kejadian, pengulangan bulanan, tampilan bulan/minggu, filter cabang.
- **Penatalayanan:**
  - Peran per jenis ibadah (v1, D-47: per cabang, berlaku untuk semua ibadah) (WL, Singer, LCD/Multimedia, Kolektan, Pembaca Ayat, Pendoa Syafaat, Penerima Tamu, Pemain Musik, Pemimpin Doa, …) + jumlah orang.
  - Tim/pool per peran.
  - Generator jadwal bulanan (D-49): rotasi adil, hormati tanggal berhalangan, batas X kali/bulan. Peringatan satu rumah tangga (D-72, 11a): jadwal menandai anggota serumah yang bertugas di hari yang sama (kotak ringkasan bulan, penanda per penugasan, petunjuk saat memilih), hanya peringatan: tidak menolak dan tidak mengubah hasil susun. Belum: cegah bentrok jam antar ibadah (ibadah belum dibedakan).
  - Konfirmasi/tolak/tukar via perangkat tertaut; tukar disetujui pengurus.
  - Push H-3 & H-1 (sudah); rekap "belum konfirmasi" untuk koordinator ada sebagai halaman rekap, dan (11c) cron harian memberi notifikasi internal + push ke pemegang `schedule.manage` bila H-3 dan H-1 masih ada penugasan yang belum dijawab (yang sedang minta tukar tidak dihitung), sekali per cabang per tanggal, isi generik tanpa nama.
  - Output publik (sesuai persetujuan) + otomatis ke warta.

### 4.6 Renungan, pengumuman, pokok doa
- Renungan: judul, tanggal tayang, referensi ayat + kutipan pendek + atribusi, isi, "doa hari ini" (opsional, `prayer`), penulis; publish terjadwal; push pagi lewat cron harian 05.00 WIB. **Foto opsional** (deskripsi wajib; tabel `media`, tampil di halaman detail dan sebagai latar kartu OG) dan **kartu ayat 9:16** (`/renungan/<id>/kartu`, PNG 1080×1920) dari kutipan yang diketik pengurus (tanpa teks Alkitab pihak ketiga; hanya renungan tayang yang punya kutipan; latar foto bila ada), dengan tombol simpan di halaman detail (Fase 12b, D-77).
- Pengumuman: periode tampil, cabang, tampil di situs/warta, push opsional.
- Pokok doa: daftar mingguan, masuk warta (bagian dari Minggu Ini §4.0).
- **Lagu minggu ini:** per ibadah, berupa nomor + buku lagu (KJ, PKJ, NKB, Buku Ende, dll; daftar singkatan bisa ditambah) **atau** judul lagu pujian. Tanpa lirik (hak cipta). Supaya jemaat bisa bersiap.
- **Kabar jemaat:** sukacita (kelahiran, pernikahan) dan **dukacita** (nama almarhum/ah, jadwal penghiburan/pemakaman; tampil dengan gaya tenang tanpa warna meriah, `design.md` §6), atas izin keluarga.

### 4.7 Keuangan & persembahan
Persembahan adalah hak gereja, tapi isu uang gereja sensitif di Indonesia; prinsipnya **transparansi dulu, cara memberi belakangan** (D-24).
- Halaman `/keuangan` per cabang, urutan: (1) ringkasan bulan lalu dari modul keuangan §4.9 (total masuk, keluar, dipakai untuk apa — diterbitkan bendahara dengan `finance.publish`, tanpa data per orang), (2) 2–3 cerita pemakaian (teks pendek) dengan satu foto opsional per bulan (D-68, deskripsi wajib, tanpa wajah/identitas penerima bantuan), (3) cara memberi: QRIS (gambar), rekening (bank, no., atas nama), keterangan per jenis, tombol salin & unduh, (4) kalimat untuk tamu: "Tamu tidak perlu memberi. Kami senang Anda hadir."
- **Visibilitas** (pengaturan gereja): `publik` (default, tautan di footer & warta) · `tautan khusus` (tidak ada di navigasi; hanya lewat warta/teks WA) · `sembunyi`.
- **Aturan tetap:** tidak pernah di beranda, tidak pernah blok halaman, tidak pernah lewat push notifikasi, tidak ada pengingat "belum memberi".
- Anti-tukar QRIS: server membaca isi QR dan menampilkan nama merchant + NMID untuk dicocokkan; halaman publik menulis "Pastikan penerima: <nama>"; perubahan butuh persetujuan admin kedua + audit; tampil "terakhir diubah". Usulan baru memberi notifikasi internal ke admin penyetuju (§4.18) selain lencana di dasbor. Isi QR **ditempel sebagai teks** hasil pindai (D-59), bukan dibaca dari gambar unggahan.
- Bukan payment gateway: tidak memproses pembayaran, tidak menyimpan data finansial jemaat.

### 4.8 Warta mingguan
- Warta = **keluaran Minggu Ini** (§4.0): halaman-halaman (D-54: turunan snapshot minggu terbit tanpa tabel sendiri; D-66: halaman manual ikut di isi minggu, bukan `bulletins`/`bulletin_blocks`) yang diisi otomatis dari minggu terbit (jadwal ibadah, tema & lagu, petugas, ulang tahun opt-in, pengumuman & kabar jemaat, pokok doa, ringkasan keuangan opsional, info persembahan sesuai visibilitas §4.7, pengumuman nikah) dan **di-snapshot saat terbit**. Halaman manual (D-66): hingga 3 tulisan (judul, teks polos ≤4000 huruf, satu foto dengan deskripsi wajib), ditulis di langkah 5 wizard dan ikut snapshot terbit; halaman manual ikut story 9:16 (Fase 12a): judul, teks (dipecah per ~450 huruf bila ada foto, ~1100 bila tidak; lanjutan berjudul "(lanjutan)") dan foto di halaman pertama, tanpa data pribadi tambahan.
- Output: web mobile-first, cetak A5/A4, gambar story 9:16 per halaman (PNG 1080×1920), share WA.
- Struktur acuan (Warta GBT Banyumas, 13 Des 2026, 8 halaman): cover + judul renungan → renungan → pokok doa → jadwal ibadah rutin → penata layanan → ulang tahun & pengumuman → penutup (jadwal singkat + sosmed).

### 4.9 Keuangan sederhana
- Kategori bebas (masuk/keluar), transaksi (tanggal, kategori, nominal, keterangan, bukti opsional), laporan bulanan (saldo awal/akhir, per kategori), export CSV, tutup buku bulanan, audit log.
- v1 (D-57): tanpa edit transaksi (hapus + catat ulang), tanpa bukti; buka kembali bulan hanya bulan tertutup terakhir oleh `giving.approve`.
- Per cabang + konsolidasi. Persembahan per jemaat **tidak dicatat** secara default (bisa dinyalakan, hanya role bendahara).

### 4.10 Notifikasi (PWA push)
| Topik | Target | Default |
|---|---|---|
| Renungan harian | perangkat yang berlangganan | pagi |
| Pengumuman penting | per cabang | saat terbit |
| Minggu Ini / warta terbit | per cabang | saat terbit (paling cepat Jumat) |
| Jadwal pelayanan saya | perangkat tertaut | H-3, H-1 |
| Ulang tahun keluarga | perangkat tertaut | pagi hari H |
| Status pengajuan | perangkat pemohon | saat berubah |
| Pengurus: pengajuan baru, kartu tamu baru, permohonan doa baru (hanya pemegang `prayer.read`), belum konfirmasi, perubahan QRIS | pengurus | real-time |

Web Push + VAPID; jam tenang 21.00–05.00; pengiriman terjadwal via cron. **Tidak ada topik persembahan/keuangan** (§4.7).

**Status kode:** sudah = renungan harian, pengumuman umum (opsional), jadwal pelayanan H-3/H-1. Belum = Minggu Ini/warta terbit, ulang tahun keluarga, status pengajuan ke pemohon (kini lewat tombol WhatsApp, D-53). Baris Pengurus: sudah = pengajuan baru, usulan rekening/QRIS, sandi direset (§4.18, 10b), belum konfirmasi (11c); belum = kartu tamu baru, permohonan doa baru.

**Cache offline (Fase 15, D-76):** `public/sw.js` didaftarkan untuk semua pengunjung (`RegisterServiceWorker` di layout, tanpa izin). Hanya navigasi GET ke jalur persis di daftar putih `/`, `/kalender`, `/warta`, `/renungan`, `/pengumuman`, `/khotbah`, `/komsel` (tanpa query) yang ditangani: jaringan lebih dulu, respons 200 same-origin yang tidak dialihkan disimpan di `ll-pages-v1` (satu entri per jalur), saat jaringan putus dilayani salinan terakhir bila ≤7 hari, selain itu halaman statis `/offline` (diprasimpan saat install). Semua permintaan lain (`/admin`, `/saya`, `/tautan`, `/ajukan/status`, `/api`, `/media`, halaman ber-query, detail renungan/warta) tidak disentuh service worker. Versi cache lama dibuang saat activate. Daftar putih tidak memeriksa `Cache-Control` karena halaman publik memang berheader `no-store` (bagian dinamis PPR).

### 4.11 Pertama kali datang & kartu tamu
- Halaman `/pertama-kali` (tautan menonjol di beranda): lima tanya-jawab (gaya + lama ibadah, pakaian, anak, parkir & akses, perlu memberi persembahan?) dan kontak WA penyambut (nama penyambut dari profil gereja). Bahasa dan "saat Anda tiba" tetap disimpan tetapi tidak ditampilkan (9e). Diisi Admin Gereja di `/admin/sambutan` (D-67): jawaban pendek, WA penyambut, dan satu foto sambutan (deskripsi wajib) yang tampil di antara judul dan tanya-jawab; jawaban yang dikosongkan disembunyikan.
- **Kartu tamu** (opsional, tanpa login): nama panggilan, no. WA (opsional), minat sebagai chip (komsel, kelas anak, didoakan, ngobrol dengan pendeta, ikut melayani), persetujuan. Kolom "datang dengan siapa" tidak lagi ada di form (kolom `companions` tetap ada di database). Masuk **antrean tindak lanjut** pengurus (`guest.manage`): Baru → Sudah dihubungi → Selesai; pengingat bila >7 hari belum dihubungi. Data dihapus otomatis setelah N bulan bila tidak menjadi jemaat (`security.md` §4).

### 4.12 Minta didoakan
- Form publik tanpa login: isi doa (dibatasi panjangnya), nama (opsional/anonim), no. WA (opsional, bila ingin dihubungi), pilihan "boleh dimasukkan pokok doa warta tanpa detail pribadi".
- Hanya pemegang `prayer.read` (Admin Gereja, Gembala — Sekretaris tidak, kecuali gereja menambahkan peran tim doa) yang membaca; tidak pernah publik tanpa izin; tidak ada prayer wall publik. Retensi pendek (`security.md` §4).

### 4.13 Ikut dari rumah
- Tautan siaran langsung (YouTube/lainnya) per ibadah di papan Minggu Ini; arsip "Khotbah minggu lalu" = tautan video + ringkasan 3–5 kalimat dari tim media. Tidak meng-hosting video sendiri.

### 4.14 Berbagi
- Setiap renungan, warta, acara, dan halaman punya tombol **Bagikan ke WhatsApp** + pratinjau tautan (gambar OG otomatis berwarna tema gereja).
- **Kartu ayat/renungan 9:16** untuk status WA/IG (referensi + kutipan pendek + atribusi): sudah ada untuk renungan tayang (`/renungan/<id>/kartu`, §4.6, D-77). Lainnya: story 9:16 warta (termasuk halaman manual) dan kartu OG beranda, warta, renungan.
- Teks WA mingguan & mode tayang: §4.0.

### 4.15 Aksesibilitas pembaca
- Pilihan ukuran huruf Normal / Besar (default) / Sangat besar, tersimpan di perangkat.
- **Dengarkan** pada renungan dan tema di papan beranda (warta belum) memakai suara bawaan perangkat (Web Speech API, tanpa server); tombol hanya tampil bila suara Bahasa Indonesia tersedia.

### 4.16 Fase berikutnya (P2, belum dirinci)
Pencari komsel dengan geolokasi · info Sekolah Minggu untuk orang tua · catat jumlah hadir per ibadah (angka, bukan nama) · RSVP acara (Natal, retret) · "Gabung pelayanan" → masuk pool penatalayanan §4.5 · editor halaman lengkap.

**Sengaja tidak dibuat:** prayer wall publik & chat (privasi, moderasi), gamifikasi/streak, pembayaran online, check-in anak, lirik lagu (hak cipta), direktori lintas instalasi (nanti, bila ada adopsi).

### 4.17 Akun pengurus (Fase 10a, D-70)
- Admin Gereja (`user.manage`) membuat akun pengurus di `/admin/pengurus`: nama lengkap + nama pengguna (huruf kecil, angka, titik, garis bawah; 3–30 karakter, tetap). Sandi sementara 12 karakter acak tampil **sekali** di layar dan diberikan langsung ke orangnya; peran diberikan lewat `/admin/peran`. Tanpa email/WhatsApp/OTP (email internal sintetis `…@pengurus.litlight.invalid`, tak pernah dikirimi apa pun).
- Layar masuk menerima nama pengguna atau email (Admin Gereja pertama dari `db:init` masuk dengan email). Akun ber-sandi sementara dialihkan ke `/admin/ganti-sandi` dan tak bisa membuka halaman atau aksi lain sebelum menggantinya; mengganti sandi (juga lewat Keamanan akun) mencabut sesi lain. Lupa sandi → Admin Gereja mereset (sandi sementara baru, sesi dicabut, wajib ganti lagi). Admin Gereja terakhir yang lupa → `pnpm db:reset-admin` di server (`install.md` §4).
- Sandi min. 8 karakter, maks. 128; sandi umum, huruf berulang, dan sandi = nama pengguna ditolak. Percobaan masuk: 5 gagal per 15 menit per nama pengguna/email → kunci sementara. Akun bisa dinonaktifkan (sesi dicabut, tak bisa masuk) dan diaktifkan lagi; tak bisa menonaktifkan diri sendiri atau Admin Gereja aktif terakhir. Audit: `staff.created`, `staff.password_reset`, `staff.disabled`, `staff.enabled`, `auth.password_changed`, `auth.login_locked` (hanya id). MFA tetap dianjurkan.
- Notifikasi "sandi akun direset" ke pemilik akun sudah ada (§4.18). **Belum:** konfirmasi ulang sandi admin sebelum mereset akun.

### 4.18 Notifikasi internal pengurus (Fase 10b, D-71)
- Menu **Notifikasi** (lencana jumlah belum dibaca) membuka `/admin/notifikasi`: daftar 50 terbaru milik akun ini, tandai satu/semua dibaca, tombol Buka ke layar terkait. Penerima ditentukan **saat notifikasi dibuat** dari peran + izin di cabang itu (satu baris per penerima di `staff_notifications`); akun nonaktif tidak menerima. Isi (judul, kalimat, tautan) tetap di kode per jenis (`src/lib/notifications/kinds.ts`), sehingga data pribadi tak mungkin ikut, termasuk lewat push service pihak ketiga. Notifikasi dibuang setelah 90 hari (cron harian).
- Push ke perangkat pengurus: tombol di `/admin/notifikasi` meminta izin hanya saat ditekan; langganan terikat akun (`staff_push_subscriptions`, terpisah dari langganan publik §4.10; masuk dengan akun lain di perangkat yang sama memindahkannya). Butuh kunci VAPID; jam tenang 21.00–05.00 WIB hanya menahan push, daftar tetap dibuat. Kegagalan notifikasi tak pernah menggagalkan aksi utamanya.
- Pemicu yang sudah ada: pengajuan layanan baru (`service_request.manage`), usulan rekening dan usulan QRIS (`giving.approve`, pengaju dikecualikan), kata sandi akun direset (ke pemilik akun, sebagai sinyal keamanan), jemaat belum konfirmasi jadwal (`schedule.manage`, cron harian H-3/H-1, 11c). Lencana jumlah di menu Pengajuan dan Keuangan tetap ada (hitungan yang menunggu), bukan diganti. Gambar akan dihapus (`gambar_akan_dihapus`, §4.19, ke Admin Gereja). **Belum:** kartu tamu dan permohonan doa baru, pesan khusus per peran, pengaturan jenis yang diterima.

### 4.19 Kebersihan media (Fase 13, D-75)
- Cron harian menjalankan `runMediaSweep` (`src/lib/media/sweep.ts`), tapi gerbang `job_runs` membuatnya jalan tiap 3 hari. Urutan: pulihkan berkas bertanda yang dipakai lagi → hapus (penyimpanan + baris) yang sudah ditandai ≥3 hari dan masih tak terpakai → tandai (`media.marked_at`) yang tak dirujuk dan berumur >3 hari → notifikasi `gambar_akan_dihapus` ke Admin Gereja bila ada yang baru ditandai. Audit `media.swept` hanya jumlah.
- Berkas yang ditandai tetap dilayani `/media/<id>`, jadi tak ada yang rusak selama tenggang. `/admin/media-bersih` (Admin Gereja) mendaftar berkas bertanda dengan perkiraan tanggal hapus dan tautan unduh cadangan (`/admin/media-bersih/<id>`, lampiran, `no-store`, hanya berkas bertanda). Gagal menghapus dari penyimpanan: baris dibiarkan, dicoba lagi putaran berikutnya.
- Tempat gambar dirujuk ada di satu modul, `src/lib/media/references.ts` (FK `logo_media_id`, `image_media_id`; jsonb `weeks`, `pages`, `church_welcome`, `finance_public_summaries.photo`). `references.int.test.ts` membandingkannya dengan skema nyata: kolom FK ke `media` atau kolom jsonb baru yang belum diputuskan menggagalkan tes. Mode demo tak melacak berkas yatim (semua kosong).

### 4.20 Surat dan piagam (Fase 14, D-74)
- **Cetak:** `/admin/surat/<id jemaat>?jenis=baptis|sidi|nikah` (izin `member.read`; tautan "Cetak surat …" muncul di detail jemaat bila tanggalnya terisi, dan di pengajuan yang Selesai dan tertaut). Data jemaat (nama, tanggal baptis/sidi/nikah, pasangan dari family tree untuk nikah, nama/kota/logo gereja) dibaca server; tanggal surat, nama dan jabatan penandatangan diisi di peramban (tidak dikirim ke server, tidak di URL). Pratinjau = surat itu sendiri; cetak lewat dialog peramban (`@page` A4/A5 per format, menu dan kontrol `print:hidden`, tanpa dependensi PDF). Penanda yang datanya kosong diperingatkan sebelum cetak. Jemaat anonim ditolak. Halaman dinamis, tak di-cache bersama; audit `letter.opened` hanya id jemaat + jenis.
- **Format:** teks dengan penanda `{{nama}} {{pasangan}} {{tanggal_baptis}} {{tanggal_sidi}} {{tanggal_nikah}} {{gereja}} {{kota}} {{tanggal_surat}}` (penanda tak dikenal ditolak; deretan 16+ digit ditolak), judul, kertas A4/A5, logo ya/tidak, jabatan penandatangan. **Bawaan di kode** (`src/lib/letters/builtin.ts`): Baptis v1, Baptis v2 (piagam), Sidi v1, Nikah v1, Nikah v2 (piagam); tak bisa diubah. `/admin/surat/format` mendaftar semuanya; **Admin Gereja** (`member.write` untuk seluruh gereja) menyalin, mengubah, menghapus format buatan gereja (tabel `letter_templates`, 038, nama unik se-gereja tanpa peduli huruf besar; "versi" = nama format yang disalin, mis. "Baptis v3"). Audit `letter.template_created/updated/deleted` hanya id.
- Belum: penyimpanan nama penandatangan bawaan per gereja, surat penyerahan anak, piagam dengan bingkai/gambar latar, riwayat perubahan satu format.

---

## 5. Stack

| Area | Pilihan |
|---|---|
| App | Next.js 16 App Router, TypeScript strict, Server Components + Server Actions |
| DB | Neon Postgres `aws-ap-southeast-1` (database saja), `@neondatabase/serverless`, migrasi SQL bernomor, tanpa ORM. Otorisasi di layer server (`can()`); RLS belum dipasang (pengaman lain: constraint DB, SQL atomik, tes otorisasi) |
| Auth pengurus | Better Auth self-managed di Next.js (tabel di Postgres Neon): nama pengguna atau email + password (tanpa sign-up publik; akun dibuat Admin Gereja, §4.17)/Google, magic link setelah ada penyedia email; MFA (TOTP) sangat dianjurkan untuk role sensitif, tidak wajib (D-15, D-16) |
| File | `src/lib/storage` (`put/get/remove`), Vercel Blob private + memori untuk demo (D-19); gambar WebP lewat `/media/<id>`, metadata di tabel `media` |
| Jobs | Vercel Cron/Schedules atau penjadwal luar memanggil endpoint ber-secret (D-19) |
| PWA | manifest, service worker (push + cache offline halaman publik, D-76), Web Push (`web-push`) |
| UI | Tailwind v4 + design tokens (CSS variables), formulir = Server Actions + zod (tanpa react-hook-form) |
| Gambar | `next/og` (story/OG warta, beranda, renungan), `sharp` (unggahan → WebP tanpa EXIF), `qrcode-generator` (QRIS) |
| Kalender | iCal (`.ics`) ditulis sendiri, pengulangan mingguan saja (D-31, tanpa `rrule`) |
| i18n | Teks UI Bahasa Indonesia langsung di kode (tanpa next-intl) |
| Test | Vitest (≥90%), Playwright |
| Paket | pnpm 12, Node 26 (`.nvmrc`) |
| Deploy | Vercel (atau host Node lain) + Neon free plan |

### 5-mock. Mode demo
`USE_MOCK_DATA=true` menjalankan seluruh aplikasi dengan data fiktif di memori (auth + profil gereja), untuk presentasi tanpa database; `false` memakai Postgres. Detail: `progress.md` D-21, risiko: `security.md` §4.

### 5a. Kinerja & cache ("wus-wus")
Anggaran (diukur di HP Android kelas menengah, 4G): beranda publik **LCP ≤ 2,0 s**, interaksi ≤ 200 ms, JS halaman publik ≤ 150 KB gzip; daftar jemaat tampil ≤ 1 s untuk 1.000 baris (paginasi 50).
- **Halaman publik** (beranda, `/c/<cabang>`, halaman bebas, warta, renungan, kalender, persembahan): dirender dari cache dan **di-revalidate per tag** (`page:<id>`, `branch:<id>`, `bulletin:<id>`, …) saat konten terbit/berubah; tidak menyentuh DB saat dibaca, jadi tidak terpengaruh cold start Neon. Blok dinamis (jadwal terdekat, ulang tahun) memakai tag data masing-masing + revalidate terjadwal pada pergantian hari. Cara memakai cache Next.js 16: baca `node_modules/next/dist/docs/` dulu.
- **Daftar jemaat & halaman pengurus:** dinamis (per pengguna), **tanpa cache bersama**. Cepat lewat paginasi keyset, indeks (nama, cabang, status), pencarian di server, `Suspense` + skeleton, prefetch tautan, dan query ramping (hanya kolom yang ditampilkan). Hanya cache per-permintaan; tidak pernah cache lintas pengguna untuk data pribadi (`security.md` T3).
- **Rasa cepat:** bar progres atas + skeleton (`design.md` §4a no. 8, D-78) memberi tanda bahwa halaman sedang dimuat; gambar di bawah lipatan `loading="lazy"`. Tidak menyentuh service worker (daftar putih D-76 tetap), dan tak ada permintaan baru.
- **Aset:** gambar dikompres/diubah ukuran saat unggah, `next/image` dengan ukuran tetap, font via `next/font`; service worker menyimpan halaman publik terakhir untuk dibuka tanpa sinyal (D-76, §4.10).
- **Pola Next.js 16 (Cache Components, aktif sejak scaffold):** halaman publik = komponen/fungsi `'use cache'` + `cacheTag(...)`, dibuang dengan `revalidateTag` di Server Action publish. Pembacaan sesi/`cookies()` hanya di area pengurus dan di balik `<Suspense>`. Rute `/admin` memakai `export const instant = false` karena CSP bernonce tidak cocok dengan shell statis (`progress.md` D-20). `'use cache: private'` hanya menyimpan di browser — boleh untuk data pengurus, tanpa cache server bersama.
- **Pengujian:** anggaran **belum** dicek otomatis di CI (rencana: Lighthouse CI atau setara; regresi melewati anggaran = gagal).

---

## 6. Skema (ringkas)

Sumber kebenaran: `db/migrations/*.sql` (001–039). Daftar tabel per area (nama persis di kode):

```
Auth (Better Auth): user (+ username, mustChangePassword, disabledAt; 033), session, account, verification, twoFactor, rateLimit,
                    login_attempts (hash pengenal + waktu, pembatasan masuk; 033),
                    staff_notifications, staff_push_subscriptions (notifikasi internal pengurus; 034),
                    service_requests.child_name/child_born_on (data anak untuk family tree; 035),
                    devotionals.image_media_id/image_alt (foto renungan; 036),
                    media.marked_at + job_runs (kebersihan media; 037), letter_templates (format surat; 038)
Gereja & akses:     churches (profil, tema, logo_media_id, setup_step, text_scale; D-64), branches (+address, maps_url; 039), service_times,
                    user_roles (peran & izin di kode, §2a), audit_log (append-only), retention_settings
Minggu Ini:         weeks (draft + published jsonb, divalidasi zod; D-29), events (D-31), pages (draft + published jsonb; D-32)
Jemaat:             members, member_branches, households, relationships (parent_of/spouse_of), consents
Perangkat jemaat:   device_links (tautan sekali pakai), devices, device_push, blockouts, push_subscriptions, push_dispatches
Penatalayanan:      ministry_roles, ministry_pool, ministry_assignments, ministry_swaps
Konten & layanan:   devotionals, announcements, sermons, komsel, guests, church_welcome, prayer_requests,
                    service_types, service_requests
Keuangan:           finance_categories, finance_transactions, finance_periods, finance_settings, finance_public_summaries,
                    giving_settings, giving_channels, giving_proposals, giving_qris, giving_qris_proposals
Berkas:             media
```

Catatan: rancangan awal (`households`+`household_members`, `service_request_events`, `church_settings`, `prayer_items`, `bulletins`, `page_versions`, `week_services`) sengaja tidak dibuat (YAGNI); lihat keputusan D-29, D-32, D-34, D-52, D-64, D-66 di `progress.md`. Kolom `branches.theme_override` menyusul bersama tema per cabang. Isi minggu dan halaman memakai jsonb; skemanya ada di zod (`src/lib/weeks`, `src/lib/pages`).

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
- **Situs gereja (riset UI 17 Des 2026, diambil langsung dari situs):** gereja besar menaruh persembahan hanya sebagai link menu/ikon (GMS "Memberi", JPCC ikon header) atau tidak sama sekali (IFGF, Abbalove), dan menonjolkan langkah berikutnya (pencari CG "Gunakan lokasi saya", cara hadir: kampus/live). Situs jemaat GKI Kota Wisata: jadwal tampil dua kali dengan isi berbeda (input ganda) dan beranda memuat teks spam kasino; rekening hanya di footer. Pengunjung baru mencari jam & lokasi (±47%) dan budaya ibadah hampir sama banyak; kecemasan tamu: pakaian, parkir, durasi, anak. A Church Near You (Gereja Inggris): satu platform untuk ±16.000 gereja, 14.000 editor relawan, 77% merasa mudah diedit.
- **Perilaku jemaat Indonesia:** website dipandang pelengkap WhatsApp, bukan pengganti; lansia kesulitan perangkat digital; loyalitas Gen Z pada gereja formal mulai goyah (BRC 2025); jemaat sering baru tahu lagu saat ibadah dimulai; buku lagu berbeda per denominasi (KJ, PKJ, NKB, Buku Ende, Gita Bakti, NKI, dll).
- **Uang gereja:** perpuluhan dan dugaan penyelewengan dana pernah viral; riset menunjukkan transparansi laporan keuangan membangun kepercayaan → §4.7.
- **Pasar:** Kemenag ±76 ribu gereja (62 ribu Protestan, 14 ribu Katolik), 29,7 juta umat.
- **Alkitab:** teks TB © LAI dirilis untuk penggunaan non-profit dengan atribusi LAI; TB-2 juga milik LAI. Jangan bundel teks Alkitab; simpan referensi ayat + kutipan pendek + atribusi + tautan.

**Sumber:** Google Play (ForJemaat, MyGereja), App Store (MyGereja), erista.io, e-gereja.com, gerejadigital.id, wartanasrani.com, help.planningcenter.com, github.com/ChurchCRM/CRM; dokumen GKJW Wlingi, cnnindonesia.com, suara.com (16 Nov 2026), Wikipedia (Child dedication, Infant baptism); mobiloud.com, Apple Developer docs, gs.statcounter.com (Agu 2026); neon.com (FAQ free plan 3 Nov 2026, blog GA 17 Sep 2026, docs regions, changelog 18 Sep 2026); copyright.sabda.org; Warta GBT Banyumas (Canva, 13 Des 2026); riset UI 17 Des 2026: gms.church, jpcc.org, elevationchurch.org, ifgf.global, abbaloveministries.org, gkikotawisata.org, churchofengland.org (A Church Near You), sermonview.com, get.tithe.ly, goodstats.id (Kemenag), bilanganresearch.com (BRC 2025), kc.umn.ac.id, journal.universitaspahlawan.ac.id, jurnal.unimed.ac.id, p2k.stekom.ac.id, wartaekonomi.co.id, prin.or.id, stewardshipspot.
