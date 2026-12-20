# Ikut berkontribusi di Lit Light

Terima kasih sudah mau ikut menjaga pelita kecil ini tetap menyala. Lit Light dibuat untuk **gereja kecil dan pengurus yang bukan teknisi**, jadi kontribusi apa pun dihargai: laporan bug, perbaikan kata di aplikasi, dokumen, tes, sampai fitur baru.

Dokumen ini punya tiga jalur. Pilih satu:

1. [Ringkasan untuk semua kontributor](#1-sebelum-mulai) (baca dulu, 3 menit)
2. [Jalur manual](#3-jalur-manual-ngoding-sendiri): Anda menulis kode sendiri
3. [Jalur vibe coding](#4-jalur-vibe-coding-dibantu-ai-agent): Anda mengarahkan AI agent (Claude Code, Codex, Cursor, Copilot, dll.), Anda yang bertanggung jawab atas hasilnya

Aturan teknis lengkap yang berlaku untuk manusia **dan** AI ada di [`AGENTS.md`](AGENTS.md). Dokumen ini hanya menunjukkan cara memakainya.

---

## 1. Sebelum mulai

**Yang kami jaga (tidak bisa ditawar):**

- **Tanpa NIK/KK/KTP**, nomor maupun scan, di mana pun.
- **Data jemaat tidak pernah publik** kecuali jemaat menyetujuinya. Data anak (<18) butuh persetujuan orang tua/wali.
- **Jangan masukkan data jemaat asli** ke issue, PR, tangkapan layar, tes, atau prompt AI. Pakai data fiktif (sudah ada di mode demo).
- **Tidak ada rahasia di Git:** `.env*`, token, dump database. Aplikasi ini hanya memakai `NEXT_PUBLIC_*` untuk nilai non-rahasia.
- Teks yang dibaca pengguna memakai **Bahasa Indonesia yang hangat dan sederhana** (lihat [`docs/design.md`](docs/design.md) bagian Bahasa). Nama di kode memakai bahasa Inggris.
- Menemukan **celah keamanan**? Jangan buka issue publik. Ikuti [`SECURITY.md`](SECURITY.md).

**Peta dokumen** (satu topik = satu dokumen, jangan menyalin isinya ke tempat lain):

| Dokumen | Isi |
|---|---|
| [`docs/progress.md`](docs/progress.md) | **Mulai di sini.** Status, tugas berikutnya, keputusan final (D-xx), fase |
| [`docs/spec.md`](docs/spec.md) | Perilaku produk, izin per peran, skema data, stack |
| [`docs/design.md`](docs/design.md) | Tampilan, aksesibilitas, bahasa UI |
| [`docs/security.md`](docs/security.md) | Keamanan, privasi, kewajiban UU PDP |
| [`docs/install.md`](docs/install.md) | Memasang dan mencadangkan (untuk pengurus gereja) |
| [`docs/landing.md`](docs/landing.md) | Landing page promo dan mode `LANDING_ONLY` |
| [`docs/README.md`](docs/README.md) | Peta kepemilikan dokumen |

**Keputusan di `docs/progress.md` §1 sudah final.** Kalau Anda merasa ada yang salah, buka issue untuk berdiskusi; jangan langsung mengubahnya lewat PR.

**Pekerjaan apa yang bisa diambil?**

- Bug dan perbaikan kecil: langsung kerjakan, lalu kirim PR.
- Fitur baru atau perubahan besar: **buka issue dulu** dan tunggu tanggapan pemilik proyek. Rencana fitur ada di `docs/progress.md` §2 (Fase 10–15a sudah dikerjakan; yang tersisa: uji perangkat nyata 15b dan rilis v1.0).
- Dokumen yang tidak cocok dengan kode: perbaiki dokumennya. **Kode dan git adalah kebenaran.**

---

## 2. Menjalankan di komputer Anda (sekali saja)

Kebutuhan: Git, [nvm](https://github.com/nvm-sh/nvm), dan akun GitHub.

```bash
git clone https://github.com/<akun-anda>/lit-light.git
cd lit-light
nvm use
npm i -g pnpm@latest-12
pnpm install --frozen-lockfile
cp .env.example .env.local
```

`.env.example` sudah berisi `USE_MOCK_DATA=true`. Isi `BETTER_AUTH_SECRET` dengan teks acak minimal 32 karakter (`openssl rand -base64 32`). Mode ini memakai **data fiktif di memori**, tanpa database.

```bash
pnpm dev
```

Buka `http://localhost:3000`. Pengurus masuk lewat `/admin`; akun demo fiktif ditampilkan di halaman masuk. Data hilang saat server dimatikan, memang begitu untuk demo.

**Kalau perubahan Anda menyentuh database,** Anda tidak perlu akun Neon: tes `*.int.test.ts` memakai Postgres sementara di memori (PGlite). Akun Neon hanya perlu bila ingin mencoba mode `USE_MOCK_DATA=false` sendiri (lihat [`docs/install.md`](docs/install.md); jangan pernah mengarahkan ke database berisi data gereja sungguhan).

**Kalau `pnpm` gagal dengan `MODULE_NOT_FOUND`:** shell Anda mungkin memakai Node lama. Jalankan `nvm use` di terminal yang sama.

Perintah yang paling sering dipakai:

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Server pengembangan |
| `pnpm test:unit` | Tes cepat (tanpa DB) |
| `pnpm test:db` | Tes yang menyentuh SQL/skema (PGlite) |
| `pnpm verify` | **Lint + typecheck + tes (coverage ≥90%) + build. Wajib hijau sebelum PR** |
| `pnpm e2e` | Tes Playwright (sekali: `pnpm exec playwright install chromium`) |
| `pnpm format` | Rapikan kode dengan Prettier |

Daftar lengkap: [`AGENTS.md`](AGENTS.md) §6.

---

## 3. Jalur manual (ngoding sendiri)

Langkah dari ide sampai PR digabung:

**A. Persiapan**

1. Baca `docs/progress.md` bagian **§0 Resume** (apa yang sedang dikerjakan, apa yang belum).
2. Baca dokumen yang relevan saja (lihat peta di atas). Cari pola yang sudah ada: `git log --oneline -15` dan lihat folder area yang akan disentuh. Tiru polanya, jangan membuat gaya baru.
3. Buka issue (untuk perubahan besar) dan tulis rencana singkat: apa yang diubah, file yang disentuh, cara mengetes.
4. Fork repo, lalu buat branch dari `main` yang up to date: `git switch -c feat/nama-pendek`.

**B. Mengerjakan**

Perubahan sekecil mungkin yang memenuhi tujuannya. Pola yang dipakai di repo ini:

- Server Components secara default; `'use client'` hanya di bagian terkecil yang butuh interaksi.
- **Semua akses data lewat `src/lib/data/*`** dan punya cabang mock (supaya demo dan tes jalan tanpa DB). Komponen tidak pernah memanggil DB langsung.
- **Server Action** selalu berurutan: autentikasi → otorisasi `can(user, izin, cabang)` → validasi zod → eksekusi → catat audit (untuk data sensitif). Audit hanya memuat id, **tidak pernah nama, no. HP, atau alamat**.
- Semua input divalidasi dengan zod (batasi panjang teks bebas); SQL selalu berparameter.
- Tanpa abstraksi atau helper umum sebelum dipakai di 3 tempat; tanpa dependensi baru kecuali ada alasan tertulis.
- Komentar kode hanya untuk menjelaskan **kenapa**, bukan **apa**.
- Aksesibilitas: WCAG 2.2 AA, huruf dasar publik 18px, target sentuh ≥48px.
- Next.js di repo ini **versi 16 dan berbeda dari yang banyak dikenal**. Sebelum memakai API yang belum akrab, baca `node_modules/next/dist/docs/`.

**C. Tes**

Kode baru atau berubah **wajib punya tes di PR yang sama**. Coverage minimum 90% (lines, statements, functions, branches); CI gagal di bawah itu.

- Logika dan komponen: `nama.test.ts(x)` di sebelah filenya.
- Menyentuh SQL atau skema: `nama.int.test.ts`, memakai `tests/helpers/test-db.ts`.
- Alur kritis (wizard awal, Siapkan Minggu, pengajuan layanan, keuangan, publish halaman) punya tes Playwright di `e2e/`.

**D. Sinkronkan dokumen** (jangan dilewatkan; PR tanpa ini akan diminta direvisi)

Tabel ini menunjukkan dokumen yang ikut berubah menurut jenis perubahan Anda:

| Anda mengubah… | Perbarui juga |
|---|---|
| Perilaku fitur | `docs/spec.md` (bagian modulnya) |
| Tampilan, teks UI, alur layar | `docs/design.md` |
| Tabel/kolom database | Buat `db/migrations/NNN_nama.sql` berikutnya (nomor terakhir saat ini **039**), jangan ubah migrasi lama; perbarui `docs/spec.md` §6; tes `*.int.test.ts` |
| Peran atau izin | `src/lib/auth/permissions.ts` + matriks `docs/spec.md` §2a + tesnya |
| Variabel env | `src/lib/env.ts` (kecuali `LANDING_ONLY`, dibaca `src/lib/landing/mode.ts`), `.env.example`, `docs/install.md`, dan `docs/security.md` bila rahasia |
| Dependensi baru | Alasan di deskripsi PR; bila menyentuh jaringan atau data jemaat, catat di `docs/security.md` |
| Header/CSP | Hanya di `src/lib/security/headers.ts`; pelonggaran dicatat di `docs/security.md` §8 |
| Blok page builder baru | Folder `src/blocks/<nama>/` (`schema.ts`, `Render.tsx`, `Editor.tsx`), daftarkan di `registry.ts`, lalu `docs/spec.md` §4.1 |
| Cara memasang/mencadangkan | `docs/install.md` |
| Keputusan baru yang memengaruhi arah | Baris `D-xx` di `docs/progress.md` §1 **setelah disetujui pemilik proyek** |

Lalu di `docs/progress.md`: centang item fase yang selesai, perbarui §0 Resume bila perlu, dan tambahkan **maksimal 3 baris** di log sesi. Satu topik = satu dokumen; dokumen lain cukup menautkan. Jangan membuat berkas dokumen baru tanpa persetujuan pemilik proyek.

> Karena `progress.md` sering berubah, PR bisa bentrok di file itu. Itu normal: `git fetch`, `git rebase origin/main` di branch Anda, selesaikan bentrokannya, lalu push ulang ke branch yang sama.

**E. Verifikasi dan kirim**

```bash
pnpm verify
```

Setelah hijau, kirim ke fork Anda dan buka PR ke `main`. Pesan commit memakai **Conventional Commits**:

```text
feat(jemaat): tambah filter status keanggotaan
fix(warta): ulang tahun tidak muncul saat persetujuan ditarik
docs(spec): selaraskan izin komsel
test(keuangan): cakup tutup buku bulan Februari
chore(deps): perbarui zod
```

`git push` memicu `pnpm verify` otomatis lewat hook husky. Jangan melewati hook (`--no-verify`); perbaiki penyebab kegagalannya.

Isi **template PR** yang muncul sendiri (apa & kenapa, daftar periksa, hal yang belum dikerjakan atau menyimpang dari spec). CI harus hijau: lint, tes, build, audit dependensi, CodeQL, dan e2e.

**F. Setelah PR dibuka**

Pemilik proyek meninjau. Balas komentar dengan commit tambahan di branch yang sama. Setelah digabung, hapus branch Anda.

---

## 4. Jalur vibe coding (dibantu AI agent)

Boleh memakai AI agent apa pun. Syaratnya: **Anda yang mengarahkan, membaca, dan bertanggung jawab atas setiap baris di PR.** PR yang jelas ditempel mentah dari AI tanpa dibaca dan dites tidak akan diterima.

### 4.1 Siapkan agent

1. Selesaikan [bagian 2](#2-menjalankan-di-komputer-anda-sekali-saja) agar aplikasinya jalan.
2. Buka agent di **folder repo**. Aturan proyek ada di `AGENTS.md` (Claude Code membacanya lewat `CLAUDE.md` yang menunjuk ke sana; banyak agent lain juga membaca `AGENTS.md` otomatis, dan bila alat Anda tidak, minta ia membacanya di awal sesi). Pastikan ia memang membacanya: tanyakan "aturan apa dari AGENTS.md yang berlaku untuk tugas ini?"
3. Beri akses hanya ke folder repo. Jangan menempelkan isi `.env.local`, token, atau data jemaat asli ke agent.

### 4.2 Alur kerja yang disarankan

**Langkah 1. Minta rencana, jangan langsung kode.** Contoh prompt:

```text
Baca AGENTS.md dan docs/progress.md §0. Tugas: <jelaskan tugas, mis. "tambah filter status
di daftar jemaat">. Sebelum mengubah apa pun, tulis rencana 3–6 poin: apa yang dikerjakan,
file yang disentuh, dokumen yang ikut berubah, dan cara mengetesnya. Cek dulu pola yang
sudah ada di kode (git log, folder terkait). Jangan menjalankan git commit atau git push.
```

Baca rencananya. Kalau tidak masuk akal atau melebar, koreksi **sekarang**; jauh lebih murah daripada membongkar kode jadi.

**Langkah 2. Minta kerjakan sesuai rencana.**

```text
Lanjutkan sesuai rencana. Perubahan sekecil mungkin, ikuti pola yang ada, tes ditulis di
perubahan yang sama. Jangan menambah dependensi tanpa menjelaskan alasannya.
```

**Langkah 3. Minta verifikasi.**

```text
Jalankan pnpm verify sampai hijau. Lalu lakukan sync check: bandingkan hasil dengan tugas
awal dan docs/spec.md poin demi poin, sebutkan yang belum dikerjakan atau menyimpang.
```

Jalankan sendiri `pnpm verify` juga bila Anda ragu dengan laporannya. Angka di terminal Anda yang berlaku.

**Langkah 4. Minta sinkronkan dokumen** (tabel di [3D](#3-jalur-manual-ngoding-sendiri)).

```text
Perbarui dokumen pemilik topik yang berubah (lihat docs/README.md), lalu docs/progress.md:
centang fase, perbarui Resume bila perlu, tambah log sesi maksimal 3 baris.
```

**Langkah 5. Anda membaca diff-nya.** `git diff` atau lihat di editor. Periksa terutama:

- Apakah ada **data pribadi** di log, URL, audit, atau contoh tes?
- Apakah ada **NIK/KK/KTP** yang menyusup? (Tidak boleh.)
- Setiap Server Action: urutan authn → authz → zod → eksekusi → audit utuh?
- Apakah ada dependensi baru, file baru yang tidak diminta, atau perubahan di file yang tak berhubungan?
- Apakah teks UI berbahasa Indonesia yang hangat, bukan terjemahan kaku?
- Apakah tes benar-benar menguji perilaku, bukan sekadar mengejar angka coverage?

**Langkah 6. Anda yang menjalankan Git.** Aturan proyek ini: **AI agent tidak pernah menjalankan** `git commit`, `git push`, `git merge`, `git rebase`, atau perintah deploy; ia hanya menyarankan perintahnya, dan Anda yang menjalankannya setelah membaca hasilnya. Minta agent menyiapkan: `git add` untuk file yang tepat, pesan commit Conventional Commits, dan teks deskripsi PR. Lalu Anda yang commit dan push.

**Langkah 7. Buka PR** dan tuliskan bahwa pekerjaan ini dibantu AI, termasuk nama alatnya. Itu bukan aib; itu membantu peninjau tahu apa yang perlu diperiksa lebih teliti.

### 4.3 Prompt siap pakai

**Memperbaiki bug**

```text
Baca AGENTS.md. Bug: <perilaku salah> pada <halaman/fitur>; seharusnya <perilaku benar>.
Cari penyebabnya dulu dan jelaskan ke saya sebelum mengubah kode. Tulis tes yang gagal
karena bug ini, lalu perbaiki, lalu pnpm verify.
```

**Fitur baru kecil**

```text
Baca AGENTS.md dan bagian yang relevan di docs/spec.md. Fitur: <deskripsi>. Pakai pola yang
sama dengan <fitur serupa, mis. renungan>: seam di src/lib/data (dengan cabang mock),
Server Action berurutan authn→authz→zod→audit, tes unit + PGlite bila menyentuh SQL.
Rencana dulu, lalu kerjakan.
```

**Migrasi database**

```text
Tambah kolom <x> ke tabel <y>. Buat migrasi bernomor berikutnya di db/migrations (jangan
ubah migrasi lama), tes *.int.test.ts untuk migrasi dan query-nya, perbarui docs/spec.md §6.
Tanpa data pribadi di audit.
```

**Memperbaiki dokumen**

```text
Bandingkan docs/<nama>.md dengan kode sebenarnya. Daftar semua yang tidak cocok (sebutkan
file dan baris kode sebagai bukti), tunggu persetujuan saya, lalu perbaiki dokumennya saja.
```

### 4.4 Jebakan umum saat vibe coding

- **Agent mengarang API Next.js.** Versi 16 berbeda dari yang banyak dipelajari model. Minta ia membaca `node_modules/next/dist/docs/` dulu.
- **"Tes lulus" tanpa dijalankan.** Selalu lihat keluaran `pnpm verify` sendiri.
- **Perubahan membengkak.** Kalau diff jauh lebih besar dari tugasnya, minta dipecah atau dikembalikan.
- **Dokumen tidak ikut diperbarui.** Agent sering lupa; tabel di [3D](#3-jalur-manual-ngoding-sendiri) adalah daftar periksa Anda.
- **Rahasia atau data nyata masuk ke prompt.** Jangan. Pakai data fiktif.
- **Agent menjalankan Git sendiri.** Hentikan dan ingatkan aturan di atas; periksa `git log` sebelum push.

---

## 5. Daftar periksa sebelum membuka PR (semua jalur)

- [ ] `pnpm verify` hijau di komputer saya
- [ ] Tes baru/berubah untuk kode yang berubah
- [ ] Saya membandingkan hasil dengan tujuan awal dan `docs/spec.md`; yang belum selesai atau menyimpang saya tulis di PR
- [ ] Dokumen pemilik topik diperbarui (tabel di 3D); `docs/progress.md` ikut diperbarui
- [ ] Tidak ada data pribadi di log/URL/audit/tes, tidak ada NIK/KK/KTP, input divalidasi zod
- [ ] Tidak ada `.env*`, rahasia, atau data jemaat asli di perubahan
- [ ] Dependensi baru (bila ada) beralasan; GitHub Action baru dipin ke SHA commit
- [ ] Bila dibantu AI: saya sudah membaca seluruh diff dan menyebutnya di PR

Template PR yang sama otomatis muncul saat membuka PR ([`.github/pull_request_template.md`](.github/pull_request_template.md)).

---

## 6. Lisensi dan etika

Dengan mengirim kontribusi, Anda setuju kode Anda dilisensikan di bawah [MIT](LICENSE) seperti seluruh proyek ini (konten bawaan seperti template dan ilustrasi: CC BY 4.0). Jangan menyalin kode atau teks dari sumber yang lisensinya tidak mengizinkan, dan **jangan membundel teks Alkitab pihak ketiga** (simpan referensi ayat dan kutipan pendek dengan atribusi).

Pertanyaan atau ragu mau mulai dari mana? Buka issue dan ceritakan; tidak ada pertanyaan yang terlalu kecil.
