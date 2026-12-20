/** Isi landing page (docs/landing.md §5). Hanya klaim yang benar di kode hari ini; tanpa angka pengguna atau testimoni. */

export const STORY = [
  'Bu Ratna, sekretaris sebuah gereja kecil, baru selesai menulis jadwal ibadah minggu depan di grup WhatsApp. Sekarang ia membuka Canva untuk warta, lalu situs gereja untuk jadwal yang sama, lalu PowerPoint untuk slide proyektor. Tema, ayat, jam, lagu: diketik untuk keempat kalinya.',
  'Hari Minggu, satu angka ternyata berbeda. Ibadah kedua di situs masih tertulis 09.00, di WhatsApp sudah 09.30. Seorang tamu baru datang terlalu pagi, berdiri sendirian di halaman, dan tidak tahu harus bertanya kepada siapa.',
  'Dengan Lit Light, Bu Ratna mengisi satu formulir: enam langkah, satu pertanyaan per layar, nilai terisi dari minggu lalu. Ia melihat pratinjau di HP, lalu menekan Terbitkan. Situs, warta, teks WhatsApp, dan slide mengikuti dari data yang sama.',
] as const

export const OUTPUTS = [
  {
    name: 'Situs gereja',
    note: 'Berganti sendiri setiap Minggu. Jam, tema, lagu, dan petugas yang sudah setuju namanya tampil.',
  },
  { name: 'Warta', note: 'Terbaca di HP, siap cetak A4 atau A5, dan ada gambar story 9:16.' },
  { name: 'Teks WhatsApp', note: 'Sudah tersusun rapi. Tinggal salin atau buka WhatsApp.' },
  { name: 'Slide proyektor', note: 'Mode tayang layar penuh dari isi minggu yang sama.' },
] as const

export const GUEST_LEADS = [
  { lead: 'Tanpa akun.', body: 'Jemaat dan tamu tidak pernah diminta mendaftar atau masuk.' },
  {
    lead: 'Tanpa tekanan.',
    body: 'Persembahan tidak muncul di beranda, dan tamu tidak wajib mengisi apa pun. Kartu tamu hanya bila mereka mau disapa.',
  },
  {
    lead: 'Mudah dibagikan.',
    body: 'Renungan menjadi kartu ayat 9:16 dan tautan WhatsApp sekali ketuk, supaya anak muda tidak perlu membuat desainnya sendiri.',
  },
  {
    lead: 'Minta didoakan secara privat.',
    body: 'Isinya hanya dibaca pendeta dan admin, tidak pernah dipajang.',
  },
] as const

export const ROLES = [
  {
    who: 'Sekretaris',
    body: 'Mengisi sekali per minggu dengan bahasa sehari-hari. Draf tersimpan otomatis, dan terbit hanya dari layar pratinjau, jadi salah klik tidak langsung tampil di depan jemaat.',
  },
  {
    who: 'Pendeta dan gembala',
    body: 'Antrean tamu baru dan permohonan doa tersaji tenang, tanpa angka-angka yang membuat merasa berjualan. Laporan jemaat sederhana tersedia untuk kunjungan.',
  },
  {
    who: 'Bendahara',
    body: 'Mengusulkan QRIS atau rekening, dan admin lain yang menyetujui: tidak ada satu orang yang bisa mengganti tujuan persembahan sendirian. Ringkasan keuangan baru tampil di publik setelah bendahara menerbitkannya, tanpa data per orang.',
  },
  {
    who: 'Pemuda multimedia',
    body: 'Mode tayang, gambar story, dan kartu ayat keluar dengan sendirinya. Waktu Anda tinggal untuk kamera dan suara, bukan menyalin teks.',
  },
  {
    who: 'Majelis dan sinode',
    body: 'Satu gereja, banyak cabang, satu data. Peran per cabang, laporan gabungan, dan catatan siapa mengubah apa.',
  },
  {
    who: 'Kontributor',
    body: 'Next.js dan Postgres dengan tes otomatis yang rapat. Menambah blok atau memperbaiki bisa manual maupun dibantu AI; aturannya ada di panduan kontribusi.',
  },
] as const

export const RULES = [
  {
    lead: 'Tanpa NIK, KK, atau KTP.',
    body: 'Datanya memang tidak pernah diminta, bukan sekadar disembunyikan.',
  },
  {
    lead: 'Jemaat yang memutuskan.',
    body: 'Nama tampil di publik hanya bila yang bersangkutan setuju. Untuk anak, orang tua atau wali yang tertaut.',
  },
  {
    lead: 'Dua kunci untuk uang.',
    body: 'Perubahan QRIS atau rekening wajib disetujui admin lain.',
  },
  {
    lead: 'Ada catatan siapa mengubah apa.',
    body: 'Log pengurus tidak menyimpan data pribadi di dalamnya.',
  },
  { lead: 'Bisa dihapus.', body: 'Anonimkan atau hapus data seseorang, dan unduh salinannya.' },
  {
    lead: 'Tanpa pelacak.',
    body: 'Tidak ada iklan dan tidak ada skrip analitik, di aplikasi maupun di halaman ini.',
  },
] as const

export const NOT_YET =
  'Yang belum kami uji: notifikasi di perangkat sungguhan dan penyimpanan foto di produksi. Belum ada gereja yang memakainya.'

export const START_PATHS = [
  {
    title: 'Coba demo',
    note: 'Tanpa memasang. Data fiktif, tidak ada yang tersimpan.',
    cta: 'Buka demo',
  },
  {
    title: 'Pasang sendiri',
    note: 'Satu repositori dan satu database Postgres. Panduannya mencakup cadangan dan pemulihan.',
    cta: 'Baca panduan',
  },
  {
    title: 'Minta ditemani',
    note: 'Masih pra-rilis, jadi kami mencari beberapa gereja kecil sebagai gereja pilot. Hubungi lewat halaman pembuatnya.',
    cta: 'Hubungi pembuatnya',
  },
] as const

export const FAQ = [
  {
    q: 'Benar-benar gratis?',
    a: 'Aplikasinya gratis dan kodenya bebas dipakai (lisensi MIT): tanpa langganan, tanpa paket berbayar. Biaya yang mungkin ada hanya hosting dan nama domain; panduan pemasangan menjelaskannya.',
  },
  {
    q: 'Data jemaat disimpan di mana?',
    a: 'Di database milik gereja sendiri, bukan di server kami. Lit Light adalah kode yang Anda pasang; pembuatnya tidak memegang data jemaat Anda.',
  },
  {
    q: 'Harus bisa coding?',
    a: 'Untuk memasang, perlu seseorang yang terbiasa dengan layanan hosting; panduannya tersedia. Untuk memakai sehari-hari, tidak: sekretariat bekerja lewat layar berbahasa biasa.',
  },
  {
    q: 'Gereja kami kecil sekali. Cocok?',
    a: 'Itu memang tujuannya: puluhan sampai ratusan jemaat, pengurus awam, dana minim. Fitur yang tidak dipakai bisa dibiarkan kosong.',
  },
  {
    q: 'Hanya untuk satu denominasi?',
    a: 'Tidak. Contoh awal mengikuti gaya ibadah kharismatik/Pentakosta, tetapi istilah dan jadwal bisa disesuaikan, dan kontribusi untuk tradisi lain disambut.',
  },
  {
    q: 'Bagaimana dengan WhatsApp yang sudah kami pakai?',
    a: 'Tetap dipakai. Lit Light menyiapkan teks dan gambarnya supaya Anda tidak mengetik ulang; jemaat tetap menerimanya di tempat yang biasa.',
  },
  {
    q: 'Apakah ini aplikasi donasi?',
    a: 'Bukan. Tidak ada payment gateway. Halaman keuangan menampilkan laporan pemakaian dulu, baru QRIS atau rekening gereja, dan tidak pernah ditonjolkan di beranda.',
  },
  {
    q: 'Siapa di balik ini, dan bagaimana kalau berhenti dikembangkan?',
    a: 'Dibuat dan dirawat oleh satu orang sebagai proyek terbuka. Karena kodenya MIT dan datanya milik gereja, Anda bisa melanjutkan sendiri, dan data bisa diekspor kapan saja.',
  },
  {
    q: 'Sudah dipakai gereja lain?',
    a: 'Belum. Ini pra-rilis, dan kami lebih suka jujur soal itu. Karena itu ada jalur gereja pilot.',
  },
] as const
