# Penanganan insiden data pribadi

> Pemilik topik: langkah dan template saat data pribadi jemaat bocor atau hilang. Selaras UU 27/2022 dan PP 33/2026 (berlaku efektif 16 Jan 2027, tenggat pemberitahuan 3×24 jam; lihat [`security.md`](security.md) §1). Ini bukan nasihat hukum: **cek ketentuan terbaru dan kanal pelaporan resmi** saat insiden terjadi.

Contoh insiden: akun pengurus diambil alih, cadangan hilang atau terbuka, kunci rahasia (`DATABASE_URL`, `BETTER_AUTH_SECRET`) tersebar, ekspor jemaat salah kirim, perangkat pengurus hilang.

## Jam pertama: hentikan kerusakan

1. Catat **waktu tahu** dan siapa yang melapor. Tenggat dihitung dari sini.
2. Putus akses: ganti kata sandi dan matikan sesi akun yang terdampak (`/admin/pengurus`: **Reset sandi** mencabut semua sesi akun itu, **Nonaktifkan** menutup akunnya; Admin Gereja terakhir: `pnpm db:reset-admin`); putar (ganti) rahasia yang tersebar di Vercel/Neon lalu *redeploy*. Mengganti `BETTER_AUTH_SECRET` mematikan semua sesi (bagus saat akun diambil alih) tetapi juga membuat MFA harus dipasang ulang.
3. Jangan hapus jejak. Simpan riwayat audit (`/admin`, Aktivitas terbaru) dan log hosting; audit log tidak bisa diubah dan tanpa data pribadi.

## Dalam 24 jam: nilai

Isi catatan ini (simpan di tempat aman, **tanpa menempel data jemaat di dalamnya**):

| Pertanyaan | Jawaban |
|---|---|
| Waktu kejadian / waktu tahu | |
| Apa yang terjadi, singkat | |
| Jenis data (kontak, tanggal lahir, doa/kesehatan, data anak, keuangan) | |
| Perkiraan jumlah orang terdampak; ada anak di bawah 18 tahun? | |
| Apakah data terbaca pihak luar, atau hanya hilang? | |
| Risiko bagi jemaat (penipuan, nama baik, keselamatan) | |
| Langkah yang sudah diambil | |

## Dalam 3×24 jam: beri tahu

Bila ada risiko bagi jemaat, beri tahu **jemaat terdampak** dan **lembaga berwenang** sesuai ketentuan yang berlaku. Template di bawah; isi tanda `[ ]`.

**Untuk jemaat (WhatsApp atau surat):**

> Shalom, kami dari [nama gereja]. Pada [tanggal] kami mengetahui bahwa [apa yang terjadi, dengan bahasa sederhana]. Data yang terdampak: [jenis data]. Kami belum/telah menemukan bukti bahwa data disalahgunakan. Yang sudah kami lakukan: [langkah]. Yang sebaiknya Anda lakukan: [mis. waspada pesan atau telepon yang mengaku dari gereja dan meminta uang atau kode; jangan klik tautan yang tidak dikenal]. Pertanyaan, hubungi [nama, kontak]. Kami mohon maaf dan terus menjaga data Anda.

**Untuk lembaga berwenang (isi dan kirim lewat kanal resmi yang berlaku):**

> Pengendali data: [nama gereja, alamat, kontak penanggung jawab]. Waktu kejadian: [ ]. Waktu diketahui: [ ]. Ringkasan kejadian: [ ]. Jenis dan perkiraan jumlah data/subjek terdampak: [ ]. Dampak yang mungkin terjadi: [ ]. Langkah penanganan dan pemulihan: [ ]. Langkah pencegahan berikutnya: [ ]. Narahubung: [ ].

Bila belum semua informasi ada, kirim yang sudah diketahui dan lengkapi menyusul.

## Sesudahnya

- Tulis ringkasan: sebab, perbaikan, siapa mengerjakan apa. Perbaiki penyebabnya (mis. MFA wajib, batasi siapa yang punya peran Admin).
- Perbarui [`security.md`](security.md) §8 bila ada temuan baru.
- Latih alur ini setahun sekali dengan skenario sederhana ("laptop sekretaris hilang").
