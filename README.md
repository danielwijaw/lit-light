<p align="center">
  <img src="assets/brand/logo.svg" width="104" alt="Logo Lit Light: pelita minyak dengan nyala api kecil">
</p>

<h1 align="center">Lit Light</h1>

<p align="center">
  <b>Pelita kecil untuk gereja kecil.</b><br>
  Aplikasi gereja open source untuk gereja-gereja kecil di Indonesia.
</p>

<p align="center">
  <a href="LICENSE"><img alt="Lisensi MIT" src="https://img.shields.io/badge/lisensi-MIT-8A5A36"></a>
  <img alt="Status: pra-rilis" src="https://img.shields.io/badge/status-pra--rilis-E8A33D">
  <a href="https://trakteer.id/danielwijaw"><img alt="Dukung lewat Trakteer" src="https://img.shields.io/badge/dukung-Trakteer-C0392B"></a>
</p>

> _"Kamu adalah garam dunia… Kamu adalah terang dunia."_ — Matius 5:13–14 (TB © LAI)

---

## Tentang

Banyak gereja kecil masih mengurus data jemaat di buku tulis, membuat warta mingguan sendiri di Canva, dan mengingatkan jadwal pelayanan satu per satu lewat WhatsApp. Lit Light ingin meringankan pekerjaan itu: satu aplikasi sederhana yang **gratis**, **bisa dipasang sendiri**, dan **cukup mudah untuk dipakai pengurus dari segala usia**.

## Fitur

- **Minggu Ini** — sekretariat mengisi sekali tiap minggu (tema, lagu, petugas, pengumuman); situs, warta, teks WhatsApp, dan slide proyektor langsung jadi
- **Situs gereja** yang berganti isi tiap pekan, dengan halaman tambahan dan pilihan warna
- **Sambut tamu baru** — halaman "Pertama kali datang?" dan kartu tamu untuk ditindaklanjuti
- **Data jemaat & keluarga** — silsilah yang rapi untuk kunjungan dan laporan, tanpa NIK
- **Jadwal penatalayanan** — dibuat otomatis, petugas bisa konfirmasi atau minta tukar dari HP
- **Kalender** ibadah dan kegiatan, bisa langsung masuk ke Google/Apple Calendar
- **Renungan harian** dan **warta mingguan** (web, cetak, dan gambar story 9:16)
- **Pengajuan layanan** oleh jemaat: penyerahan anak, baptis, pemberkatan nikah, dan lainnya
- **Keuangan & persembahan** — laporan pemakaian dana dulu, baru QRIS atau rekening gereja
- **Keuangan sederhana**, **multi cabang**, dan **notifikasi** lewat aplikasi web (PWA)

Jemaat tidak perlu membuat akun. Pengurus yang mengelola, jemaat cukup membuka.

## Prinsip

- **Gratis dan terbuka** — kode berlisensi MIT, boleh dipakai, diubah, dan dibagikan.
- **Mudah untuk siapa saja** — bahasa sehari-hari, tombol besar, huruf yang nyaman dibaca.
- **Menjaga data jemaat** — data seperlunya, dengan persetujuan, mengikuti UU Pelindungan Data Pribadi.
- **Ringan dijalankan** — cukup Vercel + Neon paket gratis untuk gereja kecil, atau di mini PC sendiri lewat Docker ([`docs/install.md`](docs/install.md) §10).

## Situs promo

Satu deployment bisa hanya menampilkan landing page promo: set `LANDING_ONLY=true` (sama saat build dan jalan); semua rute lain menjadi 404. Tidak perlu database, tetapi `next build` tetap butuh `BETTER_AUTH_SECRET` apa saja. Lihat [`docs/landing.md`](docs/landing.md) dan [`docs/install.md`](docs/install.md).

## Status

Pra-rilis (menuju v1.0): seluruh fitur di atas sudah dibangun dan lolos tes otomatis, tetapi belum dipakai gereja sungguhan dan notifikasi belum diuji di banyak perangkat. Cara memasangnya ada di [`docs/install.md`](docs/install.md); rencana kerja dan perkembangan terbaru di [`docs/progress.md`](docs/progress.md).

| Dokumen | Isi |
|---|---|
| [`docs/spec.md`](docs/spec.md) | Fitur dan cara kerja |
| [`docs/design.md`](docs/design.md) | Arah desain |
| [`docs/security.md`](docs/security.md) | Keamanan & privasi |
| [`docs/install.md`](docs/install.md) | Panduan pasang (Vercel + Neon, atau Docker self-hosted), cadangan & pemulihan, dan mode situs promo (`LANDING_ONLY`) |
| [`docs/landing.md`](docs/landing.md) | Landing page promo: riset, arah desain, penukar `LANDING_ONLY` |
| [`docs/incident.md`](docs/incident.md) | Penanganan insiden data pribadi |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Cara berkontribusi: manual dan vibe coding |
| [`AGENTS.md`](AGENTS.md) | Aturan kerja untuk kontributor dan AI agent |

Teknologi: Next.js · TypeScript · Neon (Postgres) · Better Auth · Tailwind CSS · PWA.

## Ikut membantu

Ide, masukan, laporan bug, dan kontribusi kode semuanya disambut. Mulai dari [`CONTRIBUTING.md`](CONTRIBUTING.md): ada jalur **ngoding sendiri** dan jalur **vibe coding** dengan AI agent. Aturan teknis yang berlaku untuk manusia maupun AI ada di [`AGENTS.md`](AGENTS.md). Menemukan celah keamanan? Laporkan secara pribadi sesuai [`SECURITY.md`](SECURITY.md).

## Dukung Lit Light

Lit Light dibuat dan dibagikan cuma-cuma, dan akan tetap begitu.

Kalau suatu hari aplikasi ini terasa menolong pelayanan di gereja Bapak/Ibu/Saudara, dan ada kerinduan untuk ikut menjaga pelita kecil ini tetap menyala, dukungan bisa dititipkan lewat **[Trakteer](https://trakteer.id/danielwijaw)**.

Sama sekali tidak wajib. Doa, masukan, atau sekadar kabar bahwa Lit Light dipakai di gereja Anda juga merupakan dukungan yang sangat berarti. Terima kasih, Tuhan memberkati.

## Lisensi

Kode: [MIT](LICENSE). Logo dan konten bawaan (template, ilustrasi): CC BY 4.0. Font Plus Jakarta Sans: SIL Open Font License. Kutipan Alkitab Terjemahan Baru © Lembaga Alkitab Indonesia.
