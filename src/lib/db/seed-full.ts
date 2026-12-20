import { createHash } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { crc16 } from '../giving/qris.ts'
import { BUILTIN_FORMATS } from '../letters/builtin.ts'
import { DEFAULT_WELCOME } from '../guests/welcome.ts'
import {
  DEMO_ADMIN,
  DEMO_BRANCHES,
  DEMO_CHURCH,
  DEMO_EXTRA_STAFF,
  DEMO_WELCOME,
} from '../mock/fixtures.ts'
import { addDays, jakartaDate, weekStart } from '../weeks/content.ts'
import type { Queryable } from './migrate'

// Data demo LENGKAP dan FIKTIF untuk gereja demo (semua modul terisi). Tanggal selalu relatif terhadap
// hari ini supaya demo tidak terlihat basi; dipanggil ulang tiap reset demo (docs/install.md §Demo).
// Tidak memuat NIK/KK, tidak ada nomor/rekening/QRIS nyata, dan tidak mengisi langganan push (endpoint palsu
// hanya akan menghasilkan kegagalan kirim).

const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id

/** UUID v4 deterministik per domain (3 digit hex) + nomor urut, supaya data seed bisa saling merujuk. */
const uid = (kind: string, n: number) =>
  `00000000-0000-4000-9${kind}-${n.toString().padStart(12, '0')}`
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

async function insert(db: Queryable, table: string, cols: string[], rows: unknown[][]) {
  if (rows.length === 0) return
  const params: unknown[] = []
  const values = rows
    .map(
      (r) =>
        `(${r
          .map((v) => {
            params.push(v)
            return `$${params.length}`
          })
          .join(', ')})`,
    )
    .join(', ')
  await db.query(`INSERT INTO ${table} (${cols.join(', ')}) VALUES ${values}`, params)
}

// Nomor WA fiktif (pola 628 + 9 digit) yang tidak dipakai orang sungguhan di contoh ini.
const wa = (n: number) => `62810000${n.toString().padStart(5, '0')}`

type Person = {
  key: string
  full: string
  nick: string
  sex: 'L' | 'P'
  age: number
  month: number
  day: number
  phone?: boolean
  baptized?: boolean
  sidi?: boolean
  dead?: boolean
}
type Family = {
  name: string
  address: string
  branch: string
  parents: Person[]
  kids: Person[]
}

const P = (
  key: string,
  full: string,
  nick: string,
  sex: 'L' | 'P',
  age: number,
  month: number,
  day: number,
  more: Partial<Person> = {},
): Person => ({ key, full, nick, sex, age, month, day, ...more })

const FAMILIES: Family[] = [
  {
    name: 'Keluarga Sinaga',
    address: 'Jl. Melati Raya No. 12, Kelurahan Contoh Utara',
    branch: PUSAT,
    parents: [
      P('sinaga-a', 'Binsar Sinaga', 'Pak Binsar', 'L', 52, 3, 14, { phone: true, baptized: true }),
      P('sinaga-b', 'Rosmaida Sinaga', 'Bu Rosma', 'P', 49, 9, 2, { phone: true, baptized: true }),
    ],
    kids: [
      P('sinaga-1', 'Daniel Sinaga', 'Daniel', 'L', 21, 6, 30, { phone: true, baptized: true }),
      P('sinaga-2', 'Grace Sinaga', 'Grace', 'P', 16, 11, 8),
    ],
  },
  {
    name: 'Keluarga Pangestu',
    address: 'Perumahan Contoh Indah Blok C-7',
    branch: PUSAT,
    parents: [
      P('pang-a', 'Hendra Pangestu', 'Pak Hendra', 'L', 44, 1, 21, { phone: true, baptized: true }),
      P('pang-b', 'Lestari Pangestu', 'Bu Lestari', 'P', 41, 5, 17, {
        phone: true,
        baptized: true,
      }),
    ],
    kids: [
      P('pang-1', 'Joshua Pangestu', 'Josh', 'L', 12, 2, 19),
      P('pang-2', 'Naomi Pangestu', 'Naomi', 'P', 8, 8, 25),
      P('pang-3', 'Elia Pangestu', 'Elia', 'L', 1, 12, 3),
    ],
  },
  {
    name: 'Keluarga Tampubolon',
    address: 'Jl. Kenanga No. 5, Kelurahan Contoh Utara',
    branch: PUSAT,
    parents: [
      P('tamp-a', 'Markus Tampubolon', 'Pak Markus', 'L', 63, 7, 7, {
        phone: true,
        baptized: true,
      }),
      P('tamp-b', 'Sarah Tampubolon', 'Bu Sarah', 'P', 60, 10, 12, { phone: true, baptized: true }),
    ],
    kids: [
      P('tamp-1', 'Rina Tampubolon', 'Bu Rina', 'P', 34, 4, 9, { phone: true, baptized: true }),
      P('tamp-2', 'Timotius Tampubolon', 'Timo', 'L', 29, 12, 24, { phone: true, baptized: true }),
    ],
  },
  {
    name: 'Keluarga Wijaya',
    address: 'Jl. Anggrek No. 21, Kelurahan Contoh Barat',
    branch: PUSAT,
    parents: [
      P('wij-a', 'Yohanes Wijaya', 'Pak Yo', 'L', 38, 9, 29, { phone: true, baptized: true }),
      P('wij-b', 'Maria Wijaya', 'Bu Maria', 'P', 36, 3, 3, { phone: true, baptized: true }),
    ],
    kids: [
      P('wij-1', 'Samuel Wijaya', 'Sam', 'L', 6, 7, 15),
      P('wij-2', 'Ruth Wijaya', 'Ruth', 'P', 3, 1, 28),
    ],
  },
  {
    name: 'Keluarga Lumbantobing',
    address: 'Jl. Dahlia No. 3, Kelurahan Contoh Utara',
    branch: PUSAT,
    parents: [
      P('lumb-a', 'Esther Lumbantobing', 'Oma Esther', 'P', 78, 2, 11, {
        phone: true,
        baptized: true,
        sidi: true,
      }),
    ],
    kids: [],
  },
  {
    name: 'Keluarga Santoso',
    address: 'Perumahan Contoh Indah Blok A-2',
    branch: PUSAT,
    parents: [
      P('sant-a', 'Paulus Santoso', 'Pak Paulus', 'L', 47, 6, 6, { phone: true, baptized: true }),
      P('sant-b', 'Yuliana Santoso', 'Bu Yuli', 'P', 45, 8, 18, { phone: true, baptized: true }),
    ],
    kids: [
      P('sant-1', 'Michelle Santoso', 'Mich', 'P', 19, 10, 5, { phone: true, baptized: true }),
      P('sant-2', 'Gabriel Santoso', 'Gabe', 'L', 14, 4, 22),
    ],
  },
  {
    name: 'Keluarga Hutagalung',
    address: 'Jl. Flamboyan No. 9, Kelurahan Contoh Timur',
    branch: TIMUR,
    parents: [
      P('huta-a', 'Yosef Hutagalung', 'Pak Yosef', 'L', 55, 5, 1, { phone: true, baptized: true }),
      P('huta-b', 'Dorkas Hutagalung', 'Bu Dorkas', 'P', 53, 11, 27, {
        phone: true,
        baptized: true,
      }),
    ],
    kids: [
      P('huta-1', 'Abigail Hutagalung', 'Abi', 'P', 24, 3, 16, { phone: true, baptized: true }),
      P('huta-2', 'Benaya Hutagalung', 'Benaya', 'L', 17, 9, 9),
    ],
  },
  {
    name: 'Keluarga Kusuma',
    address: 'Jl. Cempaka No. 18, Kelurahan Contoh Timur',
    branch: TIMUR,
    parents: [
      P('kus-a', 'Andreas Kusuma', 'Pak Andre', 'L', 40, 2, 2, { phone: true, baptized: true }),
      P('kus-b', 'Debora Kusuma', 'Bu Debby', 'P', 38, 7, 21, { phone: true, baptized: true }),
    ],
    kids: [
      P('kus-1', 'Kezia Kusuma', 'Kezia', 'P', 10, 5, 30),
      P('kus-2', 'Nathan Kusuma', 'Nathan', 'L', 5, 10, 14),
    ],
  },
  {
    name: 'Keluarga Panjaitan',
    address: 'Jl. Teratai No. 7, Kelurahan Contoh Timur',
    branch: TIMUR,
    parents: [
      P('panj-a', 'Bernard Panjaitan', 'Opa Bernard', 'L', 74, 8, 8, {
        phone: true,
        baptized: true,
        sidi: true,
      }),
      P('panj-b', 'Lidia Panjaitan', 'Oma Lidia', 'P', 71, 1, 9, { baptized: true, sidi: true }),
    ],
    kids: [],
  },
  {
    name: 'Keluarga Nainggolan',
    address: 'Jl. Mawar No. 30, Kelurahan Contoh Barat',
    branch: PUSAT,
    parents: [
      P('nain-a', 'Ibrahim Nainggolan', 'Pak Ibra', 'L', 58, 12, 12, {
        baptized: true,
        dead: true,
      }),
    ],
    kids: [],
  },
]

const SINGLES: { branch: string; person: Person; status?: string }[] = [
  {
    branch: PUSAT,
    person: P('s-fe', 'Febrianti Siregar', 'Febi', 'P', 26, 2, 14, { phone: true, baptized: true }),
    status: 'melayani',
  },
  {
    branch: PUSAT,
    person: P('s-ro', 'Roni Harahap', 'Roni', 'L', 31, 6, 2, { phone: true, baptized: true }),
    status: 'simpatisan',
  },
  {
    branch: PUSAT,
    person: P('s-di', 'Dimas Prakoso', 'Kak Dimas', 'L', 27, 4, 4, { phone: true, baptized: true }),
    status: 'melayani',
  },
  {
    branch: PUSAT,
    person: P('s-ma', 'Maya Anggraini', 'Maya', 'P', 23, 9, 11, { phone: true }),
    status: 'pindahan',
  },
  {
    branch: TIMUR,
    person: P('s-ta', 'Tabitha Manurung', 'Tabitha', 'P', 33, 1, 5, {
      phone: true,
      baptized: true,
    }),
    status: 'melayani',
  },
  {
    branch: TIMUR,
    person: P('s-ev', 'Evan Gunawan', 'Evan', 'L', 22, 11, 19, { phone: true }),
    status: 'simpatisan',
  },
]

export async function seedDemoFull(db: Queryable, now = new Date()): Promise<void> {
  if ((await db.query('SELECT 1 FROM members LIMIT 1')).rows.length > 0)
    throw new Error('Seed lengkap hanya untuk database yang sudah dikosongkan (lihat resetDemo).')
  const today = jakartaDate(now)
  const day = (offset: number) => addDays(today, offset)
  const year = Number(today.slice(0, 4))
  const monthOf = (offset: number) => day(offset).slice(0, 7)
  const ts = (offset: number, hh = 8) => `${day(offset)}T${String(hh).padStart(2, '0')}:00:00+07:00`
  const purge = ts(365)

  // ---------- Akun pengurus tambahan (admin & sekretaris dibuat seedDemo) ----------
  const passwordHash = await hashPassword(DEMO_ADMIN.password)
  for (const u of DEMO_EXTRA_STAFF) {
    await db.query(
      `INSERT INTO "user" ("id", "name", "email", "username", "emailVerified", "updatedAt")
       VALUES ($1, $2, $3, $4, true, now()) ON CONFLICT ("id") DO NOTHING`,
      [u.id, u.name, u.email, u.username],
    )
    await db.query(
      `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
       VALUES ($1, $2, 'credential', $3, $4, now()) ON CONFLICT ("id") DO NOTHING`,
      [`${u.id}-credential`, u.id, u.id, passwordHash],
    )
    await db.query(
      `INSERT INTO user_roles (user_id, role, branch_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [u.id, u.role, u.branchId],
    )
  }

  // ---------- Cabang: lokasi, retensi ----------
  await db.query(`UPDATE branches SET address = $2, maps_url = $3 WHERE id = $1`, [
    PUSAT,
    'Jl. Contoh Raya No. 1, Kota Contoh',
    'https://maps.google.com/?q=Kota+Contoh',
  ])
  await db.query(`UPDATE branches SET address = $2, maps_url = $3 WHERE id = $1`, [
    TIMUR,
    'Jl. Contoh Timur No. 20, Kota Contoh',
    'https://maps.google.com/?q=Kota+Contoh+Timur',
  ])
  await insert(db, 'retention_settings', ['branch_id'], [[PUSAT], [TIMUR]])

  // ---------- Sambutan tamu & format surat ----------
  await db.query(`INSERT INTO church_welcome (church_id, content) VALUES ($1, $2::jsonb)`, [
    DEMO_CHURCH.id,
    JSON.stringify({
      ...DEFAULT_WELCOME,
      ...DEMO_WELCOME,
      access:
        'Parkir motor dan mobil tersedia di halaman gereja; ada jalur kursi roda di pintu samping.',
      kids: 'Sekolah Minggu pukul 09.30 untuk usia 3–12 tahun, ada penjaga di ruang bayi.',
    }),
  ])
  const letterSeed = BUILTIN_FORMATS.filter((f) => f.id.endsWith('-v1')).slice(0, 3)
  await insert(
    db,
    'letter_templates',
    ['church_id', 'kind', 'name', 'title', 'body', 'paper', 'show_logo', 'signer_title'],
    letterSeed.map((f) => [
      DEMO_CHURCH.id,
      f.kind,
      `${f.name} (Pelita Kasih)`,
      f.title,
      f.body,
      f.paper,
      true,
      'Gembala Jemaat',
    ]),
  )

  // ---------- Jemaat: rumah tangga, anggota, cabang, keluarga, persetujuan ----------
  const ids = new Map<string, string>()
  let mi = 0
  let hi = 0
  const memberRows: unknown[][] = []
  const branchRows: unknown[][] = []
  const householdRows: unknown[][] = []
  const relRows: unknown[][] = []
  const consentRows: unknown[][] = []

  const addPerson = (p: Person, household: string | null, branch: string, status = 'tetap') => {
    const id = uid('001', ++mi)
    ids.set(p.key, id)
    const by = year - p.age
    memberRows.push([
      id,
      p.full,
      p.nick,
      p.sex,
      p.day,
      p.month,
      by,
      p.phone ? wa(mi) : null,
      p.dead ? 'meninggal' : 'hidup',
      p.baptized ? `${by + Math.min(p.age, 15)}-0${(p.month % 9) + 1}-10` : null,
      p.sidi ? `${by + 18}-06-15` : null,
      household,
    ])
    branchRows.push([
      id,
      branch,
      status,
      true,
      `${Math.min(Math.max(by + 1, 2010), year - 1)}-01-05`,
    ])
    return id
  }

  for (const f of FAMILIES) {
    const hid = uid('002', ++hi)
    householdRows.push([hid, f.name, f.address])
    const parents = f.parents.map((p, i) =>
      addPerson(p, hid, f.branch, i === 0 && f.name === 'Keluarga Wijaya' ? 'melayani' : 'tetap'),
    )
    const kids = f.kids.map((k) => addPerson(k, hid, f.branch))
    if (parents.length === 2) {
      const [a, b] = parents[0] < parents[1] ? [parents[0], parents[1]] : [parents[1], parents[0]]
      relRows.push([
        a,
        b,
        'spouse_of',
        'menikah',
        `${year - Math.min(f.parents[0].age, f.parents[1].age) + 25}-04-12`,
      ])
    }
    for (const k of kids)
      for (const p of parents) relRows.push([p, k, 'parent_of', 'kandung', null])
  }
  // Rina (anak Tampubolon) sudah menikah dengan Roni? Tidak: dibiarkan lajang; Timotius lajang.
  // Daniel Sinaga & Michelle Santoso: satu rumah tangga masing-masing, tanpa relasi tambahan.
  for (const s of SINGLES) addPerson(s.person, null, s.branch, s.status)

  // Satu orang terdaftar di dua cabang (jemaat lintas cabang, D-41).
  const crossId = ids.get('s-di')!
  branchRows.push([crossId, TIMUR, 'simpatisan', false, `${year - 1}-03-01`])
  // Satu anggota diarsipkan (pindah) dan satu anggota lama keluar, untuk memperlihatkan arsip.
  const archivedId = uid('001', ++mi)
  ids.set('arch', archivedId)
  memberRows.push([
    archivedId,
    'Gideon Silalahi',
    'Gideon',
    'L',
    15,
    6,
    year - 35,
    wa(mi),
    'hidup',
    `${year - 30}-05-05`,
    null,
    null,
  ])
  branchRows.push([archivedId, PUSAT, 'tetap', true, `${year - 6}-02-02`])

  await insert(db, 'households', ['id', 'name', 'address'], householdRows)
  await insert(
    db,
    'members',
    [
      'id',
      'full_name',
      'nickname',
      'sex',
      'birth_day',
      'birth_month',
      'birth_year',
      'wa',
      'life_status',
      'baptized_on',
      'sidi_on',
      'household_id',
    ],
    memberRows,
  )
  await insert(
    db,
    'member_branches',
    ['member_id', 'branch_id', 'status', 'is_primary', 'joined_on'],
    branchRows,
  )
  await db.query(
    `UPDATE member_branches SET left_on = $3, left_reason = 'pindah' WHERE member_id = $1 AND branch_id = $2`,
    [archivedId, PUSAT, day(-40)],
  )
  await insert(
    db,
    'relationships',
    ['person_a', 'person_b', 'type', 'subtype', 'married_on'],
    relRows,
  )

  // Persetujuan: dewasa menyetujui sendiri; anak disetujui orang tua tertaut (D-35).
  const recorder = 'demo-secretary'
  for (const f of FAMILIES) {
    for (const p of f.parents) {
      if (p.dead) continue
      const id = ids.get(p.key)!
      consentRows.push([id, 'warta', 'form', null, recorder, ts(-90)])
      consentRows.push([id, 'kontak', 'lisan', null, recorder, ts(-90)])
      if (p.age < 60) consentRows.push([id, 'ulang_tahun', 'kertas', null, recorder, ts(-60)])
    }
    const guardian = ids.get(f.parents[0].key)!
    for (const k of f.kids) {
      const id = ids.get(k.key)!
      if (k.age < 18) consentRows.push([id, 'warta', 'form', guardian, recorder, ts(-30)])
      else consentRows.push([id, 'foto', 'form', null, recorder, ts(-30)])
    }
  }
  for (const s of SINGLES)
    consentRows.push([ids.get(s.person.key)!, 'kontak', 'form', null, recorder, ts(-20)])
  consentRows.push([ids.get('pang-1')!, 'foto', 'form', ids.get('pang-a')!, recorder, ts(-30)])
  await insert(
    db,
    'consents',
    ['member_id', 'purpose', 'method', 'granted_by', 'recorded_by', 'granted_at'],
    consentRows,
  )
  // Satu persetujuan yang ditarik (riwayat tetap tercatat).
  await db.query(
    `INSERT INTO consents (member_id, purpose, method, recorded_by, granted_at, withdrawn_at)
     VALUES ($1, 'foto', 'lisan', $2, $3, $4)`,
    [ids.get('wij-a')!, recorder, ts(-120), ts(-45)],
  )

  // ---------- Komsel dan acara ----------
  // (komsel dasar sudah diisi seedDemo)
  const E = (
    branch: string | null,
    title: string,
    description: string,
    location: string,
    start: number,
    from: string,
    to: string | null,
    repeat: 'none' | 'weekly' = 'none',
    until: number | null = null,
  ) => [
    branch,
    title,
    description,
    location,
    day(start),
    from,
    to,
    repeat,
    until === null ? null : day(until),
  ]
  const nextSunday = (7 - new Date(`${today}T00:00:00Z`).getUTCDay()) % 7
  await insert(
    db,
    'events',
    [
      'branch_id',
      'title',
      'description',
      'location',
      'starts_on',
      'start_time',
      'end_time',
      'repeat',
      'repeat_until',
    ],
    [
      E(
        PUSAT,
        'Ibadah Raya I',
        'Pujian, doa, dan firman. Sekolah Minggu berjalan bersamaan.',
        'Ruang ibadah utama',
        nextSunday - 7 * 4,
        '07:00',
        '08:30',
        'weekly',
        180,
      ),
      E(
        PUSAT,
        'Ibadah Raya II',
        'Ibadah keluarga, ada siaran langsung.',
        'Ruang ibadah utama',
        nextSunday - 7 * 4,
        '09:30',
        '11:00',
        'weekly',
        180,
      ),
      E(
        TIMUR,
        'Ibadah Cabang Timur',
        'Ibadah keluarga di cabang Timur.',
        'Aula Cabang Timur',
        nextSunday - 7 * 4,
        '08:00',
        '09:30',
        'weekly',
        180,
      ),
      E(
        PUSAT,
        'Doa Pagi',
        'Doa syafaat singkat sebelum aktivitas.',
        'Ruang doa',
        3 - new Date(`${today}T00:00:00Z`).getUTCDay(),
        '05:30',
        '06:15',
        'weekly',
        120,
      ),
      E(
        PUSAT,
        'Latihan Paduan Suara',
        'Terbuka bagi yang ingin bergabung.',
        'Ruang ibadah utama',
        4 - new Date(`${today}T00:00:00Z`).getUTCDay() + 7,
        '19:00',
        '21:00',
        'weekly',
        120,
      ),
      E(
        null,
        'Perjamuan Kudus',
        'Seluruh cabang. Silakan hadir dengan hati yang tenang.',
        'Cabang masing-masing',
        nextSunday + 7,
        '09:30',
        '11:00',
      ),
      E(
        null,
        'Natal Bersama Jemaat',
        'Perayaan Natal seluruh cabang, ada drama anak dan makan bersama.',
        'Gedung Serbaguna Kota Contoh',
        5,
        '17:00',
        '20:00',
      ),
      E(
        PUSAT,
        'Bakti Sosial Dapur Kasih',
        'Membagikan 100 paket sembako untuk warga sekitar. Relawan dicari.',
        'Halaman gereja',
        12,
        '08:00',
        '12:00',
      ),
      E(
        TIMUR,
        'Retret Pemuda',
        'Dua hari satu malam, daftar lewat kakak komsel.',
        'Villa Contoh, Puncak',
        19,
        '07:00',
        '17:00',
      ),
      E(
        PUSAT,
        'Seminar Keluarga',
        'Membangun rumah tangga yang saling menguatkan.',
        'Ruang serbaguna',
        26,
        '13:00',
        '16:00',
      ),
      E(
        null,
        'Doa Malam Tahun Baru',
        'Menutup tahun dengan syukur dan doa bersama.',
        'Ruang ibadah utama',
        11,
        '21:00',
        '23:30',
      ),
      E(
        PUSAT,
        'Pelatihan Pelayan Baru',
        'Untuk penyambut, multimedia, dan pemusik.',
        'Ruang kelas',
        -14,
        '10:00',
        '12:00',
      ),
    ],
  )

  // ---------- Minggu Ini ----------
  const monday = weekStart(now)
  const svc = (
    label: string,
    time: string,
    theme: string,
    ref: string,
    preacher: string,
    songs: string[],
    live = '',
  ) => ({
    label,
    time,
    theme,
    scriptureRef: ref,
    preacher,
    livestreamUrl: live,
    songs,
  })
  const weekRows = [
    [
      PUSAT,
      addDays(monday, -7),
      {
        liturgicalName: 'Adven I',
        services: [
          svc(
            'Ibadah Raya',
            '09:30',
            'Berjaga dan berharap',
            'Lukas 21:34-36',
            'Pdt. Contoh Satu',
            ['Terang Dunia', 'Datanglah Imanuel'],
          ),
        ],
        announcements: [
          { kind: 'umum', text: 'Persiapan Natal: latihan drama anak setiap Sabtu pukul 15.00.' },
        ],
        manualPages: [],
      },
      true,
    ],
    [
      PUSAT,
      monday,
      {
        liturgicalName: 'Adven IV',
        services: [
          svc(
            'Ibadah Raya I',
            '07:00',
            'Terang yang tidak padam',
            'Yohanes 1:5',
            'Pdt. Contoh Satu',
            ['Terang Dunia', 'Kudus Kudus Kudus'],
          ),
          svc(
            'Ibadah Raya II',
            '09:30',
            'Terang yang tidak padam',
            'Yohanes 1:5',
            'Pdt. Contoh Satu',
            ['Terang Dunia', 'Kudus Kudus Kudus', 'Besar Setia-Mu'],
            'https://www.youtube.com/@contoh-demo',
          ),
        ],
        announcements: [
          { kind: 'umum', text: 'Latihan paduan suara Kamis pukul 19.00 di ruang utama.' },
          {
            kind: 'umum',
            text: 'Dapur Kasih membutuhkan 10 relawan untuk bakti sosial pekan depan.',
          },
          {
            kind: 'sukacita',
            text: 'Selamat atas kelahiran putra keluarga Pangestu, Elia. Tuhan memberkati.',
          },
          {
            kind: 'dukacita',
            text: 'Turut berduka atas berpulangnya Bapak Ibrahim Nainggolan. Kiranya keluarga dikuatkan.',
          },
        ],
        manualPages: [
          {
            title: 'Sepatah kata dari Gembala',
            body: 'Saudara-saudara terkasih, menjelang Natal mari kita menyiapkan hati lebih dulu daripada menyiapkan pesta.\n\nTerima kasih atas kesetiaan semua pelayan sepanjang tahun ini.',
            image: null,
          },
        ],
      },
      true,
    ],
    [
      PUSAT,
      addDays(monday, 7),
      {
        liturgicalName: 'Natal',
        services: [
          svc(
            'Ibadah Natal',
            '09:30',
            'Imanuel, Allah beserta kita',
            'Matius 1:23',
            'Pdt. Contoh Satu',
            ['Malam Kudus', 'Hai Dunia Gembiralah'],
          ),
        ],
        announcements: [],
        manualPages: [],
      },
      false,
    ],
    [
      TIMUR,
      monday,
      {
        liturgicalName: 'Adven IV',
        services: [
          svc(
            'Ibadah Cabang Timur',
            '08:00',
            'Terang yang tidak padam',
            'Yohanes 1:5',
            'Pdt. Contoh Dua',
            ['Terang Dunia', 'Besar Setia-Mu'],
          ),
        ],
        announcements: [{ kind: 'umum', text: 'Pendaftaran retret pemuda dibuka sampai Jumat.' }],
        manualPages: [],
      },
      true,
    ],
  ] as const
  for (const [branch, startsOn, content, published] of weekRows) {
    const json = JSON.stringify(content)
    await db.query(
      `INSERT INTO weeks (branch_id, starts_on, draft, published, published_at)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5)
       ON CONFLICT (branch_id, starts_on) DO UPDATE SET draft = EXCLUDED.draft,
         published = EXCLUDED.published, published_at = EXCLUDED.published_at`,
      [
        branch,
        startsOn,
        json,
        published ? json : null,
        published ? new Date(`${startsOn}T01:00:00Z`) : null,
      ],
    )
  }

  // ---------- Renungan ----------
  const devo = (
    offset: number,
    title: string,
    ref: string,
    body: string,
    prayer: string,
    status: 'terbit' | 'draf' = 'terbit',
  ) => [PUSAT, title, day(offset), ref, '', 'parafrasa', body, 'Tim Renungan', status, prayer]
  const devos = [
    [
      'Terang di tengah gelap',
      'Yohanes 1:5',
      'Terang tidak pernah menunggu gelap menyingkir lebih dulu. Ia hadir, dan gelap tidak mengalahkannya.\n\nHari ini mungkin ada ruangan dalam hidup kita yang terasa gelap: pekerjaan, hubungan, atau kesehatan. Undanglah terang itu masuk, sekecil apa pun nyalanya.',
      'Tuhan, nyalakan terang-Mu di bagian hidupku yang paling gelap hari ini. Amin.',
    ],
    [
      'Menanti dengan sabar',
      'Mazmur 27:14',
      'Menanti sering terasa seperti tidak berbuat apa-apa, padahal menanti adalah bentuk percaya.\n\nPilih satu hal yang sedang kamu tunggu, lalu serahkan kepada Tuhan dengan kata-katamu sendiri.',
      'Ajar aku menanti tanpa gelisah, ya Tuhan. Amin.',
    ],
    [
      'Cukuplah kasih karunia-Ku',
      '2 Korintus 12:9',
      'Kelemahan bukan aib yang harus disembunyikan. Di sanalah kuasa Tuhan paling terlihat.\n\nHari ini, jujurlah tentang satu kelemahanmu di hadapan Tuhan.',
      'Terima kasih Tuhan, kasih karunia-Mu cukup bagiku. Amin.',
    ],
    [
      'Pelayan yang setia',
      'Lukas 16:10',
      'Kesetiaan dibangun dari hal-hal kecil yang tidak dilihat orang: datang tepat waktu, menepati janji, menutup pintu dengan pelan.\n\nTuhan melihat semuanya.',
      'Tolong aku setia pada hal kecil hari ini. Amin.',
    ],
    [
      'Damai yang melampaui akal',
      'Filipi 4:6-7',
      'Damai bukan berarti masalah hilang, tetapi hati dijaga di tengah masalah.\n\nSebutkan kekhawatiranmu satu per satu dalam doa, lalu ucapkan syukur setelahnya.',
      'Jagalah hati dan pikiranku, ya Tuhan. Amin.',
    ],
    [
      'Berbagi yang kita punya',
      'Kisah Para Rasul 20:35',
      'Memberi tidak menunggu kaya. Satu piring makan, satu jam waktu, satu pesan penyemangat, semuanya berarti.\n\nSiapa yang bisa kamu sapa hari ini?',
      'Bukalah mataku melihat kebutuhan di sekitarku. Amin.',
    ],
    [
      'Pulang ke rumah Bapa',
      'Lukas 15:20',
      'Sang ayah tidak menunggu anaknya selesai berpidato. Ia berlari memeluknya.\n\nBerapa pun jauhnya kita pergi, pintu itu tetap terbuka.',
      'Bapa, terima kasih menerimaku pulang. Amin.',
    ],
    [
      'Doa yang jujur',
      'Mazmur 62:9',
      'Tuhan tidak butuh kata-kata indah; Ia ingin hati yang tercurah.\n\nMulailah doa hari ini dengan kalimat paling jujur yang kamu punya.',
      'Inilah isi hatiku, Tuhan, dengarlah. Amin.',
    ],
    [
      'Garam dan terang',
      'Matius 5:13-16',
      'Garam bekerja tanpa terlihat; terang bekerja dengan terlihat. Keduanya dibutuhkan.\n\nPelayanan kecil di rumah, kantor, dan sekolah adalah panggilan yang sama pentingnya.',
      'Pakailah aku di tempat aku berada. Amin.',
    ],
    [
      'Kasih yang sabar',
      '1 Korintus 13:4',
      'Kasih itu sabar. Kesabaran terbesar sering diuji di rumah sendiri.\n\nPilih satu momen hari ini untuk menjawab dengan lembut.',
      'Ubahlah ketidaksabaranku menjadi kasih. Amin.',
    ],
    [
      'Bersyukur dalam segala hal',
      '1 Tesalonika 5:18',
      'Bersyukur bukan menyangkal kesulitan, tetapi menemukan alasan untuk tetap berterima kasih di dalamnya.\n\nTuliskan tiga hal kecil yang kamu syukuri malam ini.',
      'Terima kasih untuk hari ini, Tuhan. Amin.',
    ],
    [
      'Gembala yang baik',
      'Yohanes 10:11',
      'Gembala yang baik mengenal domba-dombanya satu per satu, bahkan namamu.\n\nKamu tidak sendirian di jalan ini.',
      'Tuntunlah aku hari ini, Gembalaku. Amin.',
    ],
  ]
  const devoRows = devos.map(([t, r, b, p], i) => devo(-(devos.length - 1 - i), t, r, b, p))
  devoRows.push(
    devo(
      1,
      'Natal: Allah turun menjumpai kita',
      'Matius 1:23',
      'Natal adalah kisah Allah yang mendekat, bukan manusia yang mendaki.\n\nSiapkan hatimu menyambut-Nya, bukan hanya rumahmu.',
      'Datanglah, Tuhan Yesus, ke dalam hatiku. Amin.',
    ),
  )
  devoRows.push(
    devo(
      2,
      'Sukacita para gembala',
      'Lukas 2:10',
      'Kabar baik pertama justru diberikan kepada orang-orang sederhana di padang.\n\nTuhan tidak memilih berdasarkan kedudukan.',
      'Terima kasih Tuhan atas kabar baik-Mu. Amin.',
    ),
  )
  devoRows.push(
    devo(
      4,
      'Draf: Menyambut tahun baru',
      'Yesaya 43:19',
      'Draf untuk renungan akhir tahun. Belum final.',
      'Draf doa.',
      'draf',
    ),
  )
  await insert(
    db,
    'devotionals',
    [
      'branch_id',
      'title',
      'publish_on',
      'verse_ref',
      'verse_quote',
      'verse_attribution',
      'body',
      'author',
      'status',
      'prayer',
    ],
    devoRows,
  )

  // ---------- Khotbah ----------
  const sermon = (
    offset: number,
    title: string,
    preacher: string,
    ref: string,
    summary: string,
    n: number,
    status: 'terbit' | 'draf' = 'terbit',
  ) => [
    PUSAT,
    title,
    day(offset),
    preacher,
    ref,
    status === 'terbit' ? `https://www.youtube.com/watch?v=demo${String(n).padStart(7, '0')}` : '',
    summary,
    status,
  ]
  await insert(
    db,
    'sermons',
    [
      'branch_id',
      'title',
      'preached_on',
      'preacher',
      'verse_ref',
      'video_url',
      'summary',
      'status',
    ],
    [
      sermon(
        -(new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Terang yang tidak padam',
        'Pdt. Contoh Satu',
        'Yohanes 1:1-14',
        'Terang Kristus hadir di dunia yang gelap dan tidak dikalahkan oleh kegelapan.',
        1,
      ),
      sermon(
        -7 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Berjaga dan berharap',
        'Pdt. Contoh Satu',
        'Lukas 21:34-36',
        'Menyambut kedatangan Tuhan dengan hidup yang sadar dan penuh harap.',
        2,
      ),
      sermon(
        -14 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Hidup yang bersyukur',
        'Pdt. Contoh Dua',
        '1 Tesalonika 5:16-18',
        'Tiga perintah pendek: bersukacitalah, berdoalah, bersyukurlah.',
        3,
      ),
      sermon(
        -21 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Murid yang melayani',
        'Gembala Demo',
        'Markus 10:43-45',
        'Kebesaran dalam Kerajaan Allah diukur dari kerelaan melayani.',
        4,
      ),
      sermon(
        -28 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Iman dan perbuatan',
        'Pdt. Contoh Satu',
        'Yakobus 2:14-26',
        'Iman yang hidup menghasilkan perbuatan kasih yang nyata.',
        5,
      ),
      sermon(
        -35 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Pengampunan tanpa batas',
        'Pdt. Contoh Dua',
        'Matius 18:21-35',
        'Mengampuni berarti melepaskan, bukan melupakan.',
        6,
      ),
      sermon(
        -42 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Rumah di atas batu',
        'Gembala Demo',
        'Matius 7:24-27',
        'Mendengar firman dan melakukannya meneguhkan fondasi hidup.',
        7,
      ),
      sermon(
        -49 - (new Date(`${today}T00:00:00Z`).getUTCDay() || 7),
        'Doa Bapa Kami',
        'Pdt. Contoh Satu',
        'Matius 6:9-13',
        'Pola doa yang sederhana dan penuh arah.',
        8,
      ),
      sermon(
        7,
        'Draf: Imanuel',
        'Pdt. Contoh Satu',
        'Matius 1:18-25',
        'Draf khotbah Natal.',
        9,
        'draf',
      ),
    ],
  )

  // ---------- Pengumuman ----------
  const ann = (
    branch: string | null,
    kind: string,
    title: string,
    body: string,
    from: number,
    to: number,
    status: string,
    consent = false,
  ) => [branch, kind, title, body, day(from), day(to), status, consent]
  await insert(
    db,
    'announcements',
    ['branch_id', 'kind', 'title', 'body', 'starts_on', 'ends_on', 'status', 'family_consent'],
    [
      ann(
        null,
        'umum',
        'Ibadah Natal 25 Desember',
        'Ibadah Natal pukul 09.30 di semua cabang. Datang lebih awal, kursi terbatas.',
        -3,
        6,
        'terbit',
      ),
      ann(
        PUSAT,
        'umum',
        'Relawan Dapur Kasih',
        'Dibutuhkan 10 relawan untuk bakti sosial. Daftar ke kantor gereja atau lewat WhatsApp.',
        -2,
        12,
        'terbit',
      ),
      ann(
        TIMUR,
        'umum',
        'Pendaftaran Retret Pemuda',
        'Pendaftaran dibuka sampai Jumat. Biaya terjangkau, ada subsidi.',
        -1,
        5,
        'terbit',
      ),
      ann(
        null,
        'sukacita',
        'Kelahiran putra keluarga Pangestu',
        'Dengan sukacita kami mengabarkan lahirnya Elia, putra Bapak Hendra dan Ibu Lestari.',
        -5,
        9,
        'terbit',
        true,
      ),
      ann(
        PUSAT,
        'dukacita',
        'Berpulangnya Bapak Ibrahim Nainggolan',
        'Kebaktian penghiburan dilaksanakan Selasa pukul 19.00 di rumah duka. Mari kita doakan keluarga.',
        -4,
        3,
        'terbit',
        true,
      ),
      ann(
        PUSAT,
        'umum',
        'Jadwal kantor selama Natal',
        'Kantor gereja tutup pada 25–26 Desember.',
        0,
        8,
        'draf',
      ),
      ann(
        PUSAT,
        'umum',
        'Seminar Parenting (sudah selesai)',
        'Terima kasih kepada seluruh peserta.',
        -30,
        -20,
        'terbit',
      ),
    ],
  )

  // ---------- Kartu tamu & doa ----------
  const guest = (
    branch: string,
    nick: string,
    phone: number | null,
    comp: string,
    interests: string[],
    status: string,
    off: number,
  ) => [
    branch,
    nick,
    phone === null ? null : wa(phone),
    comp,
    interests,
    ts(off),
    status,
    status === 'baru' ? null : ts(off + 1),
    purge,
  ]
  await insert(
    db,
    'guests',
    [
      'branch_id',
      'nickname',
      'wa',
      'companions',
      'interests',
      'consent_at',
      'status',
      'contacted_at',
      'purge_after',
    ],
    [
      guest(PUSAT, 'Pak Hadi', 901, 'Istri dan dua anak', ['komsel', 'sekolah_minggu'], 'baru', -1),
      guest(PUSAT, 'Citra', 902, '', ['komsel'], 'baru', -2),
      guest(PUSAT, 'Bu Tuti', 903, 'Suami', [], 'dihubungi', -9),
      guest(PUSAT, 'Kevin', null, 'Teman kantor', ['pemuda'], 'selesai', -16),
      guest(TIMUR, 'Opa Sihombing', 904, '', ['kunjungan'], 'dihubungi', -6),
      guest(TIMUR, 'Lia', 905, 'Pacar', ['pemuda'], 'baru', 0),
    ],
  )
  const prayer = (
    branch: string,
    body: string,
    name: string | null,
    phone: number | null,
    share: boolean,
    status: string,
    off: number,
    bulletin: string | null = null,
  ) => [
    branch,
    body,
    name,
    phone === null ? null : wa(phone),
    share,
    ts(off),
    status,
    status === 'ditutup' ? ts(off + 5) : null,
    status === 'ditutup' ? ts(off + 5 + 90) : purge,
    bulletin,
  ]
  await insert(
    db,
    'prayer_requests',
    [
      'branch_id',
      'body',
      'name',
      'wa',
      'share_in_bulletin',
      'consent_at',
      'status',
      'closed_at',
      'purge_after',
      'bulletin_text',
    ],
    [
      prayer(
        PUSAT,
        'Mohon doa untuk ayah saya yang sedang menjalani operasi jantung minggu depan.',
        'Keluarga Sinaga',
        906,
        true,
        'baru',
        -1,
        'Doa untuk kesembuhan seorang bapak yang akan dioperasi.',
      ),
      prayer(
        PUSAT,
        'Pekerjaan baru: sedang menunggu hasil wawancara. Mohon doa hikmat.',
        null,
        null,
        false,
        'baru',
        -2,
      ),
      prayer(
        PUSAT,
        'Doakan pernikahan kami agar saling memahami kembali.',
        'Pasangan muda',
        907,
        false,
        'didoakan',
        -6,
      ),
      prayer(
        PUSAT,
        'Ujian akhir anak saya SMA, mohon doa ketenangan.',
        'Ibu di Cabang Pusat',
        null,
        true,
        'didoakan',
        -8,
        'Doa untuk para siswa yang menghadapi ujian.',
      ),
      prayer(
        TIMUR,
        'Ibu saya sakit lama, mohon kekuatan bagi seluruh keluarga.',
        'Anonim',
        null,
        false,
        'baru',
        0,
      ),
      prayer(
        TIMUR,
        'Bersyukur atas pekerjaan yang Tuhan beri, mohon doa agar tetap rendah hati.',
        null,
        null,
        false,
        'ditutup',
        -25,
      ),
      prayer(
        PUSAT,
        'Pergumulan keuangan keluarga karena usaha sepi.',
        null,
        908,
        false,
        'ditutup',
        -40,
      ),
    ],
  )

  // ---------- Penatalayanan ----------
  const roleNames: [string, number][] = [
    ['Pemimpin Pujian', 1],
    ['Pemusik', 3],
    ['Multimedia', 2],
    ['Penyambut', 3],
    ['Kolektan', 2],
    ['Guru Sekolah Minggu', 2],
  ]
  const roleIds = roleNames.map((_, i) => uid('003', i + 1))
  await insert(
    db,
    'ministry_roles',
    ['id', 'branch_id', 'name', 'headcount'],
    roleNames.map(([n, h], i) => [roleIds[i], PUSAT, n, h]),
  )
  const pool: [number, string[]][] = [
    [0, ['s-di', 'sinaga-1', 's-fe']],
    [1, ['sinaga-1', 'sant-1', 's-di', 'tamp-2']],
    [2, ['sant-1', 'sant-2', 'pang-a']],
    [3, ['sinaga-b', 'pang-b', 'wij-b', 'sant-b', 'tamp-b']],
    [4, ['sinaga-a', 'tamp-a', 'sant-a', 'wij-a']],
    [5, ['tamp-1', 'wij-b', 's-fe', 'sant-b']],
  ]
  await insert(
    db,
    'ministry_pool',
    ['role_id', 'member_id'],
    pool.flatMap(([r, ks]) => ks.map((k) => [roleIds[r], ids.get(k)!])),
  )
  const sundays = [-21, -14, -7, 0, 7, 14].map((o) => day(nextSunday + o))
  const statuses = ['accepted', 'accepted', 'pending', 'declined', 'accepted', 'swapped']
  let ai = 0
  const assignRows: unknown[][] = []
  const assignIds: string[] = []
  for (const [si, sunday] of sundays.entries()) {
    for (const [r, ks] of pool) {
      const n = Math.min(roleNames[r][1], ks.length)
      for (let j = 0; j < n; j++) {
        const id = uid('004', ++ai)
        assignIds.push(id)
        const past = sunday < today
        const status = past ? 'accepted' : statuses[(si + j + r) % statuses.length]
        assignRows.push([id, PUSAT, roleIds[r], ids.get(ks[(j + si) % ks.length])!, sunday, status])
      }
    }
  }
  // buang duplikat (role, tanggal, anggota) yang mungkin muncul dari rotasi
  const seen = new Set<string>()
  const uniqueAssign = assignRows.filter((r) => {
    const k = `${r[2]}|${r[4]}|${r[3]}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  await insert(
    db,
    'ministry_assignments',
    ['id', 'branch_id', 'role_id', 'member_id', 'service_date', 'status'],
    uniqueAssign,
  )
  const swapTarget = uniqueAssign.find((r) => r[5] === 'swapped')
  if (swapTarget)
    await insert(db, 'ministry_swaps', ['assignment_id', 'status'], [[swapTarget[0], 'open']])
  await insert(
    db,
    'blockouts',
    ['member_id', 'on_date'],
    [
      [ids.get('sant-1')!, sundays[3]],
      [ids.get('s-fe')!, sundays[4]],
      [ids.get('wij-b')!, sundays[3]],
    ],
  )
  await insert(
    db,
    'devices',
    ['member_id', 'branch_id', 'token_hash'],
    [[ids.get('sant-1')!, PUSAT, sha('demo-device-1')]],
  )
  await insert(
    db,
    'device_links',
    ['member_id', 'branch_id', 'token_hash', 'created_by', 'expires_at'],
    [[ids.get('s-di')!, PUSAT, sha('demo-link-1'), 'demo-secretary', ts(2)]],
  )

  // ---------- Pengajuan layanan ----------
  const ST = {
    baptis: uid('005', 1),
    sidi: uid('005', 2),
    nikah: uid('005', 3),
    anak: uid('005', 4),
    konseling: uid('005', 5),
    kunjungan: uid('005', 6),
  }
  await insert(
    db,
    'service_types',
    ['id', 'branch_id', 'name', 'description', 'lead_days', 'checklist', 'questions', 'kind'],
    [
      [
        ST.baptis,
        PUSAT,
        'Baptisan',
        'Baptis air untuk yang sudah percaya dan siap.',
        30,
        [
          'Mengikuti kelas persiapan',
          'Surat pengantar dari gereja asal (bila ada)',
          'Wawancara dengan gembala',
        ],
        ['Sejak kapan percaya?', 'Mengapa ingin dibaptis?'],
        'baptis',
      ],
      [
        ST.sidi,
        PUSAT,
        'Sidi',
        'Peneguhan iman anggota yang sudah dewasa.',
        30,
        ['Kelas katekisasi selesai', 'Wawancara'],
        ['Kelas katekisasi di mana?'],
        'sidi',
      ],
      [
        ST.nikah,
        PUSAT,
        'Pemberkatan Nikah',
        'Pemberkatan pernikahan di gereja.',
        90,
        [
          'Bimbingan pranikah',
          'Surat baptis kedua mempelai',
          'Pengumuman jemaat dua kali',
          'Surat izin orang tua',
        ],
        ['Rencana tanggal', 'Jumlah tamu'],
        'nikah',
      ],
      [
        ST.anak,
        PUSAT,
        'Penyerahan Anak',
        'Menyerahkan anak kepada Tuhan dalam ibadah.',
        14,
        ['Orang tua mengikuti kelas singkat'],
        ['Nama panggilan anak'],
        'anak',
      ],
      [
        ST.konseling,
        PUSAT,
        'Konseling Pastoral',
        'Pendampingan pribadi atau keluarga bersama gembala.',
        3,
        [],
        ['Topik umum (tanpa detail pribadi)'],
        'lainnya',
      ],
      [
        ST.kunjungan,
        PUSAT,
        'Kunjungan Rumah Sakit/Rumah',
        'Kunjungan doa bagi yang sakit atau berduka.',
        1,
        [],
        ['Lokasi umum'],
        'lainnya',
      ],
    ],
  )
  const req = (
    n: number,
    type: keyof typeof ST,
    typeName: string,
    applicant: string,
    phone: number,
    details: string,
    answers: [string, string][],
    status: string,
    created: number,
    extras: Partial<{
      preferred: number
      scheduled: number
      note: string
      checklist: string[]
      checked: number[]
      kind: string
      member: string
      childName: string
      childBorn: number
      lead: number
    }> = {},
  ) => {
    const closed = status === 'selesai' || status === 'ditolak'
    return [
      PUSAT,
      ST[type],
      typeName,
      applicant,
      wa(phone),
      details,
      JSON.stringify(answers.map(([q, a]) => ({ q, a }))),
      extras.preferred === undefined ? null : day(extras.preferred),
      status,
      extras.scheduled === undefined ? null : day(extras.scheduled),
      extras.note ?? '',
      extras.checklist ?? [],
      extras.checked ?? [],
      sha(`demo-request-${n}`),
      ts(created),
      ts(created),
      closed ? ts(created + 7) : null,
      closed ? ts(created + 7 + 90) : purge,
      extras.kind ?? 'lainnya',
      extras.lead ?? 0,
      extras.member ? ids.get(extras.member)! : null,
      extras.childName ?? null,
      extras.childBorn === undefined ? null : day(extras.childBorn),
    ]
  }
  await insert(
    db,
    'service_requests',
    [
      'branch_id',
      'type_id',
      'type_name',
      'applicant_name',
      'wa',
      'details',
      'answers',
      'preferred_date',
      'status',
      'scheduled_on',
      'note',
      'checklist',
      'checked',
      'token_hash',
      'consent_at',
      'created_at',
      'closed_at',
      'purge_after',
      'kind',
      'lead_days',
      'member_id',
      'child_name',
      'child_born_on',
    ],
    [
      req(
        1,
        'baptis',
        'Baptisan',
        'Michelle Santoso',
        909,
        'Ingin dibaptis di ibadah Natal.',
        [
          ['Sejak kapan percaya?', 'Sejak SMP, ikut komsel pemuda.'],
          ['Mengapa ingin dibaptis?', 'Ingin menyatakan iman di depan jemaat.'],
        ],
        'dijadwalkan',
        -10,
        {
          preferred: 12,
          scheduled: 12,
          checklist: [
            'Mengikuti kelas persiapan',
            'Surat pengantar dari gereja asal (bila ada)',
            'Wawancara dengan gembala',
          ],
          checked: [0, 2],
          kind: 'baptis',
          lead: 30,
          member: 'sant-1',
          note: 'Wawancara sudah selesai, tinggal kelas terakhir.',
        },
      ),
      req(
        2,
        'nikah',
        'Pemberkatan Nikah',
        'Timotius Tampubolon',
        910,
        'Rencana menikah tahun depan.',
        [
          ['Rencana tanggal', 'Awal Maret'],
          ['Jumlah tamu', '150 orang'],
        ],
        'diverifikasi',
        -6,
        {
          preferred: 80,
          checklist: [
            'Bimbingan pranikah',
            'Surat baptis kedua mempelai',
            'Pengumuman jemaat dua kali',
            'Surat izin orang tua',
          ],
          checked: [0],
          kind: 'nikah',
          lead: 90,
          member: 'tamp-2',
        },
      ),
      req(
        3,
        'anak',
        'Penyerahan Anak',
        'Hendra Pangestu',
        911,
        'Menyerahkan putra kami.',
        [['Nama panggilan anak', 'Elia']],
        'diajukan',
        -1,
        {
          preferred: 21,
          kind: 'anak',
          lead: 14,
          childName: 'Elia Pangestu',
          childBorn: -17,
          checklist: ['Orang tua mengikuti kelas singkat'],
        },
      ),
      req(
        4,
        'konseling',
        'Konseling Pastoral',
        'Seorang jemaat',
        912,
        'Butuh didampingi terkait keluarga.',
        [['Topik umum (tanpa detail pribadi)', 'Keluarga']],
        'diajukan',
        0,
        { preferred: 3 },
      ),
      req(
        5,
        'sidi',
        'Sidi',
        'Gabriel Santoso',
        913,
        'Sudah selesai katekisasi.',
        [['Kelas katekisasi di mana?', 'Di gereja ini, kelas remaja']],
        'selesai',
        -30,
        {
          scheduled: -14,
          kind: 'sidi',
          lead: 30,
          checklist: ['Kelas katekisasi selesai', 'Wawancara'],
          checked: [0, 1],
          note: 'Sidi sudah dilaksanakan.',
        },
      ),
      req(
        6,
        'kunjungan',
        'Kunjungan Rumah Sakit/Rumah',
        'Keluarga Hutagalung',
        914,
        'Mohon dikunjungi, ibu dirawat di RS.',
        [['Lokasi umum', 'RS Contoh Timur']],
        'selesai',
        -12,
        { scheduled: -10, note: 'Sudah dikunjungi oleh gembala.' },
      ),
      req(
        7,
        'baptis',
        'Baptisan',
        'Seorang simpatisan',
        915,
        'Belum memenuhi kelas persiapan.',
        [
          ['Sejak kapan percaya?', 'Baru setahun.'],
          ['Mengapa ingin dibaptis?', 'Ingin ikut-ikutan teman.'],
        ],
        'ditolak',
        -20,
        {
          kind: 'baptis',
          lead: 30,
          note: 'Disarankan mengikuti kelas persiapan terlebih dahulu, lalu mengajukan kembali.',
        },
      ),
    ],
  )

  // ---------- Keuangan & persembahan ----------
  const cats: [string, string, string, 'masuk' | 'keluar'][] = [
    ['p-umum', 'Persembahan Umum', '', 'masuk'],
    ['p-perpuluhan', 'Perpuluhan', '', 'masuk'],
    ['p-khusus', 'Persembahan Khusus', '', 'masuk'],
    ['p-donasi', 'Donasi Diakonia', '', 'masuk'],
    ['k-ops', 'Operasional', '', 'keluar'],
    ['k-utilitas', 'Listrik dan Air', '', 'keluar'],
    ['k-honor', 'Honor Pelayan', '', 'keluar'],
    ['k-diakonia', 'Diakonia', '', 'keluar'],
    ['k-gedung', 'Pemeliharaan Gedung', '', 'keluar'],
    ['k-misi', 'Misi', '', 'keluar'],
  ]
  const catId = new Map<string, string>()
  const catRows: unknown[][] = []
  let ci = 0
  for (const branch of [PUSAT, TIMUR]) {
    for (const [k, name, , kind] of cats) {
      const id = uid('006', ++ci)
      catId.set(`${branch}|${k}`, id)
      catRows.push([id, branch, name, kind])
    }
  }
  await insert(db, 'finance_categories', ['id', 'branch_id', 'name', 'kind'], catRows)
  const monthsBack = 5
  const openingMonth = (() => {
    const [y, m] = monthOf(0).split('-').map(Number)
    const d = new Date(Date.UTC(y, m - 1 - monthsBack, 1))
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  })()
  await insert(
    db,
    'finance_settings',
    ['branch_id', 'opening_balance', 'opening_month'],
    [
      [PUSAT, 25_000_000, openingMonth],
      [TIMUR, 6_000_000, openingMonth],
    ],
  )
  const monthStarts: string[] = []
  for (let b = monthsBack; b >= 0; b--) {
    const [y, m] = monthOf(0).split('-').map(Number)
    const d = new Date(Date.UTC(y, m - 1 - b, 1))
    monthStarts.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  type Tx = { branch: string; cat: string; on: string; amount: number; note: string }
  const txs: Tx[] = []
  monthStarts.forEach((ym, mi2) => {
    const scale = 1 + mi2 * 0.03
    const T = (branch: string, cat: string, dd: number, amount: number, note: string) =>
      txs.push({
        branch,
        cat,
        on: `${ym}-${String(dd).padStart(2, '0')}`,
        amount: Math.round((amount * scale) / 1000) * 1000,
        note,
      })
    for (const [i, dd] of [6, 13, 20, 27].entries())
      T(PUSAT, 'p-umum', dd, 4_200_000 + i * 150_000, `Persembahan ibadah minggu ke-${i + 1}`)
    T(PUSAT, 'p-perpuluhan', 5, 11_500_000, 'Perpuluhan bulanan')
    T(PUSAT, 'p-khusus', 18, 2_000_000, mi2 % 2 ? 'Persembahan misi' : 'Persembahan syukur')
    T(PUSAT, 'p-donasi', 10, 1_500_000, 'Donasi sembako')
    T(PUSAT, 'k-ops', 8, 3_100_000, 'ATK dan konsumsi')
    T(PUSAT, 'k-utilitas', 15, 2_450_000, 'Listrik, air, internet')
    T(PUSAT, 'k-honor', 25, 9_000_000, 'Honor pelayan penuh waktu')
    T(PUSAT, 'k-diakonia', 20, 1_800_000, 'Bantuan keluarga membutuhkan')
    if (mi2 % 2 === 0) T(PUSAT, 'k-gedung', 12, 3_500_000, 'Perbaikan sound system dan AC')
    if (mi2 % 3 === 0) T(PUSAT, 'k-misi', 22, 2_000_000, 'Dukungan misi daerah')
    for (const [i, dd] of [6, 13, 20, 27].entries())
      T(TIMUR, 'p-umum', dd, 1_600_000 + i * 50_000, `Persembahan ibadah minggu ke-${i + 1}`)
    T(TIMUR, 'p-perpuluhan', 5, 4_200_000, 'Perpuluhan bulanan')
    T(TIMUR, 'k-ops', 9, 1_100_000, 'Konsumsi dan ATK')
    T(TIMUR, 'k-utilitas', 15, 900_000, 'Listrik dan air')
    T(TIMUR, 'k-honor', 25, 3_000_000, 'Honor pelayan')
  })
  const todayStr = today
  const pastTxs = txs.filter((t) => t.on <= todayStr)
  await insert(
    db,
    'finance_transactions',
    ['branch_id', 'category_id', 'occurred_on', 'amount', 'note', 'created_by'],
    pastTxs.map((t) => [
      t.branch,
      catId.get(`${t.branch}|${t.cat}`)!,
      t.on,
      t.amount,
      t.note,
      'demo-treasurer',
    ]),
  )
  // Periode lalu ditutup, dan ringkasannya diterbitkan ke halaman keuangan publik.
  const closed = monthStarts.slice(0, -1)
  await insert(
    db,
    'finance_periods',
    ['branch_id', 'period', 'closed_by'],
    closed.flatMap((p) => [
      [PUSAT, p, 'demo-treasurer'],
      [TIMUR, p, 'demo-treasurer'],
    ]),
  )
  const catName = (k: string) => cats.find((c) => c[0] === k)![1]
  const summaryRows = closed.slice(-3).map((p) => {
    const mine = pastTxs.filter((t) => t.branch === PUSAT && t.on.startsWith(p))
    const by = (kind: 'p' | 'k') => {
      const m = new Map<string, number>()
      for (const t of mine.filter((x) => x.cat.startsWith(kind)))
        m.set(catName(t.cat), (m.get(catName(t.cat)) ?? 0) + t.amount)
      return [...m].map(([name, total]) => ({ name, total }))
    }
    const masukByCategory = by('p')
    const keluarByCategory = by('k')
    return [
      PUSAT,
      p,
      JSON.stringify({
        masuk: masukByCategory.reduce((s, c) => s + c.total, 0),
        keluar: keluarByCategory.reduce((s, c) => s + c.total, 0),
        masukByCategory,
        keluarByCategory,
      }),
      JSON.stringify([
        'Dapur Kasih membagikan sembako kepada puluhan keluarga di sekitar gereja.',
        'Sound system ruang ibadah diperbaiki sehingga firman terdengar lebih jelas.',
      ]),
      'demo-treasurer',
    ]
  })
  await insert(
    db,
    'finance_public_summaries',
    ['branch_id', 'period', 'totals', 'stories', 'published_by'],
    summaryRows,
  )

  await insert(
    db,
    'giving_settings',
    ['branch_id', 'visibility'],
    [
      [PUSAT, 'publik'],
      [TIMUR, 'tautan'],
    ],
  )
  const chPusat1 = uid('007', 1)
  const chPusat2 = uid('007', 2)
  await insert(
    db,
    'giving_channels',
    ['id', 'branch_id', 'bank', 'number', 'holder', 'note'],
    [
      [
        chPusat1,
        PUSAT,
        'Bank Contoh A',
        '1234567890',
        'Gereja Pelita Kasih (Demo)',
        'Persembahan umum',
      ],
      [
        chPusat2,
        PUSAT,
        'Bank Contoh B',
        '9876543210',
        'Gereja Pelita Kasih (Demo)',
        'Persembahan khusus dan misi',
      ],
      [
        uid('007', 3),
        TIMUR,
        'Bank Contoh A',
        '5550001112',
        'Gereja Pelita Kasih Cabang Timur (Demo)',
        '',
      ],
    ],
  )
  await insert(
    db,
    'giving_proposals',
    [
      'branch_id',
      'action',
      'channel_id',
      'bank',
      'number',
      'holder',
      'note',
      'proposed_by',
      'proposed_at',
      'status',
      'decided_by',
      'decided_at',
    ],
    [
      [
        PUSAT,
        'add',
        null,
        'Bank Contoh C',
        '1112223334',
        'Gereja Pelita Kasih (Demo)',
        'Rekening baru untuk pembangunan',
        'demo-treasurer',
        ts(-1),
        'menunggu',
        null,
        null,
      ],
      [
        PUSAT,
        'add',
        null,
        'Bank Contoh B',
        '9876543210',
        'Gereja Pelita Kasih (Demo)',
        'Persembahan khusus dan misi',
        'demo-treasurer',
        ts(-30),
        'disetujui',
        DEMO_ADMIN.id,
        ts(-29),
      ],
      [
        PUSAT,
        'add',
        null,
        'Bank Contoh D',
        '4445556667',
        'A.n. pribadi',
        'Rekening pribadi',
        'demo-treasurer',
        ts(-50),
        'ditolak',
        DEMO_ADMIN.id,
        ts(-49),
      ],
    ],
  )
  // QRIS statis fiktif dengan CRC yang benar (merchant dan NMID rekaan).
  const tlv = (id: string, v: string) => `${id}${String(v.length).padStart(2, '0')}${v}`
  const qrisBody =
    tlv('00', '01') +
    tlv('01', '11') +
    tlv('51', tlv('00', 'ID.CO.QRIS.WWW') + tlv('02', 'ID1020000000001') + tlv('03', 'UMI')) +
    tlv('52', '8661') +
    tlv('53', '360') +
    tlv('58', 'ID') +
    tlv('59', 'GEREJA PELITA KASIH DEMO') +
    tlv('60', 'KOTA CONTOH') +
    '6304'
  const qris = qrisBody + crc16(qrisBody)
  await insert(
    db,
    'giving_qris',
    ['branch_id', 'payload', 'merchant', 'city', 'nmid'],
    [[PUSAT, qris, 'GEREJA PELITA KASIH DEMO', 'KOTA CONTOH', 'ID1020000000001']],
  )
  await insert(
    db,
    'giving_qris_proposals',
    [
      'branch_id',
      'action',
      'payload',
      'merchant',
      'city',
      'nmid',
      'proposed_by',
      'proposed_at',
      'status',
    ],
    [
      [
        TIMUR,
        'set',
        qris,
        'GEREJA PELITA KASIH DEMO',
        'KOTA CONTOH',
        'ID1020000000001',
        'demo-treasurer',
        ts(-2),
        'menunggu',
      ],
    ],
  )

  // ---------- Halaman tambahan ----------
  const blk = (n: number, type: string, props: unknown) => ({
    id: uid('008', n),
    type,
    hidden: false,
    props,
  })
  const page = (
    slug: string,
    title: string,
    template: string,
    blocks: unknown[],
    published: boolean,
    menu: number | null,
  ) => [
    PUSAT,
    slug,
    title,
    template,
    JSON.stringify(blocks),
    published ? JSON.stringify(blocks) : null,
    published ? title : null,
    published ? ts(-14) : null,
    menu !== null,
    menu ?? 0,
  ]
  await insert(
    db,
    'pages',
    [
      'branch_id',
      'slug',
      'title',
      'template',
      'draft',
      'published',
      'published_title',
      'published_at',
      'show_in_menu',
      'menu_order',
    ],
    [
      page(
        'tentang-kami',
        'Tentang Kami',
        'tentang',
        [
          blk(1, 'text', {
            heading: 'Siapa kami',
            body: 'Gereja Pelita Kasih (Demo) adalah contoh gereja kecil yang bertumbuh bersama. Kami percaya gereja adalah keluarga, tempat setiap orang dikenal dan dikasihi.\n\nDimulai dari persekutuan di ruang tamu, kini kami memiliki dua cabang dan belasan komsel.',
          }),
          blk(2, 'quote', {
            reference: 'Matius 5:14',
            text: 'Kamu adalah terang dunia.',
            attribution: 'parafrasa',
          }),
          blk(3, 'person', {
            name: 'Gembala Demo',
            role: 'Gembala Sidang',
            bio: 'Melayani jemaat sejak 2010, mencintai kopi dan kunjungan rumah.',
            photoMediaId: '',
            photoWidth: 0,
            photoHeight: 0,
          }),
          blk(4, 'guest_card', {
            heading: 'Baru pertama kali datang?',
            body: 'Isi kartu tamu singkat, kami ingin menyapa Anda.',
          }),
        ],
        true,
        1,
      ),
      page(
        'jadwal-lokasi',
        'Jadwal & Lokasi',
        'jadwal',
        [
          blk(5, 'text', {
            heading: 'Ibadah kami',
            body: 'Ibadah Raya I pukul 07.00 dan Ibadah Raya II pukul 09.30 setiap Minggu. Cabang Timur pukul 08.00.',
          }),
          blk(6, 'contact', {
            address: 'Jl. Contoh Raya No. 1, Kota Contoh',
            wa: '628100000000',
            hours: 'Senin–Jumat, 09.00–15.00',
          }),
          blk(7, 'whatsapp', {
            label: 'Tanya penyambut',
            wa: '628100000000',
            message: 'Shalom, saya ingin berkunjung ke ibadah Minggu.',
          }),
        ],
        true,
        2,
      ),
      page(
        'pelayanan-anak',
        'Pelayanan Anak',
        'anak',
        [
          blk(8, 'text', {
            heading: 'Sekolah Minggu',
            body: 'Setiap Minggu pukul 09.30 untuk anak usia 3–12 tahun. Anak belajar cerita Alkitab lewat lagu, permainan, dan kerajinan tangan.',
          }),
          blk(9, 'faq', {
            items: [
              {
                q: 'Anak usia berapa yang bisa ikut?',
                a: 'Usia 3 sampai 12 tahun. Balita bisa di ruang bayi bersama penjaga.',
              },
              {
                q: 'Apakah ada pendamping?',
                a: 'Ya, setiap kelas didampingi dua guru yang sudah dilatih.',
              },
            ],
          }),
          blk(10, 'whatsapp', {
            label: 'Tanya pembina',
            wa: '628100000000',
            message: 'Shalom, saya ingin bertanya tentang pelayanan anak.',
          }),
        ],
        true,
        3,
      ),
      page(
        'video-natal',
        'Persiapan Natal',
        'kosong',
        [
          blk(11, 'text', {
            heading: 'Persiapan Natal',
            body: 'Ikuti kilas balik Natal tahun lalu dan bantu kami menyiapkan perayaan tahun ini.',
          }),
          blk(12, 'youtube', { title: 'Kilas balik Natal', videoId: 'demo0000001' }),
        ],
        true,
        null,
      ),
      page(
        'pelayanan-kasih',
        'Pelayanan Kasih (draf)',
        'kosong',
        [
          blk(13, 'text', {
            heading: 'Dapur Kasih',
            body: 'Draf halaman tentang pelayanan sosial gereja. Belum diterbitkan.',
          }),
        ],
        false,
        null,
      ),
    ],
  )

  // ---------- Notifikasi pengurus & jejak audit ----------
  const N = (
    user: string,
    branch: string | null,
    kind: string,
    title: string,
    body: string,
    url: string,
    off: number,
    read: boolean,
  ) => [user, branch, kind, title, body, url, ts(off, 9), read ? ts(off, 12) : null]
  await insert(
    db,
    'staff_notifications',
    ['user_id', 'branch_id', 'kind', 'title', 'body', 'url', 'created_at', 'read_at'],
    [
      N(
        DEMO_ADMIN.id,
        PUSAT,
        'doa_baru',
        'Permohonan doa baru',
        'Ada 2 permohonan doa menunggu.',
        '/admin/doa',
        -1,
        false,
      ),
      N(
        DEMO_ADMIN.id,
        PUSAT,
        'layanan_baru',
        'Pengajuan layanan baru',
        'Penyerahan anak dari keluarga Pangestu.',
        '/admin/layanan',
        -1,
        false,
      ),
      N(
        DEMO_ADMIN.id,
        PUSAT,
        'giving_menunggu',
        'Perubahan rekening menunggu persetujuan',
        'Bendahara mengusulkan rekening baru.',
        '/admin/persembahan',
        -1,
        false,
      ),
      N(
        'demo-secretary',
        PUSAT,
        'tamu_baru',
        'Kartu tamu baru',
        'Dua tamu baru mengisi kartu minggu ini.',
        '/admin/tamu',
        -1,
        false,
      ),
      N(
        'demo-secretary',
        PUSAT,
        'belum_konfirmasi',
        'Jadwal pelayan belum dikonfirmasi',
        '3 petugas belum menjawab untuk Minggu depan.',
        '/admin/pelayan',
        -2,
        true,
      ),
      N(
        'demo-pastor',
        PUSAT,
        'doa_baru',
        'Permohonan doa baru',
        'Ada 2 permohonan doa menunggu.',
        '/admin/doa',
        -1,
        false,
      ),
      N(
        'demo-treasurer',
        PUSAT,
        'giving_diputuskan',
        'Usulan rekening ditolak',
        'Rekening pribadi tidak dapat dipakai sebagai kanal gereja.',
        '/admin/persembahan',
        -49,
        true,
      ),
    ],
  )
  const A = (
    actor: string,
    action: string,
    type: string | null,
    target: string | null,
    branch: string | null,
    details: object,
    off: number,
  ) => [actor, action, type, target, branch, JSON.stringify(details), ts(off, 10)]
  await insert(
    db,
    'audit_log',
    ['actor_user_id', 'action', 'target_type', 'target_id', 'branch_id', 'details', 'at'],
    [
      A(DEMO_ADMIN.id, 'auth.login', null, null, null, {}, -1),
      A('demo-secretary', 'week.published', 'week', monday, PUSAT, { id: monday }, -2),
      A('demo-secretary', 'member.update', 'member', ids.get('pang-b')!, PUSAT, { fields: 2 }, -3),
      A(
        'demo-secretary',
        'announcement.published',
        'announcement',
        null,
        PUSAT,
        { kind: 'sukacita' },
        -5,
      ),
      A('demo-treasurer', 'giving.proposed', 'giving_channel', null, PUSAT, { action: 'add' }, -1),
      A(
        DEMO_ADMIN.id,
        'giving.update',
        'giving_channel',
        chPusat2,
        PUSAT,
        { action: 'add', decision: 'disetujui' },
        -29,
      ),
      A(
        DEMO_ADMIN.id,
        'giving.update',
        'giving_channel',
        null,
        PUSAT,
        { action: 'add', decision: 'ditolak' },
        -49,
      ),
      A(
        'demo-treasurer',
        'finance.period_closed',
        'finance_period',
        closed.at(-1)!,
        PUSAT,
        { period: closed.at(-1) },
        -3,
      ),
      A('demo-pastor', 'prayer.status', 'prayer_request', null, PUSAT, { status: 'didoakan' }, -6),
      A(DEMO_ADMIN.id, 'staff.created', 'user', 'demo-pastor', null, { role: 'pastor' }, -60),
      A(DEMO_ADMIN.id, 'member.transferred', 'member', crossId, PUSAT, { to: TIMUR }, -100),
    ],
  )
}
