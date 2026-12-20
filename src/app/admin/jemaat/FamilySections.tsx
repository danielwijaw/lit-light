import { ROW_BTN, ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { Notice } from '@/components/admin/AdminPage'
import { BTN_PRIMARY, LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { inputClass } from '@/blocks/fields'
import type { ConsentView, FamilyView, KinView, PersonRef } from '@/lib/data/family'
import {
  CONSENT_METHODS,
  CONSENT_PURPOSES,
  METHOD_LABELS,
  PARENT_SUBTYPES,
  PURPOSE_LABELS,
  SPOUSE_SUBTYPES,
  SUBTYPE_LABELS,
} from '@/lib/members/family'
import {
  addRelationAction,
  grantConsentAction,
  removeRelationAction,
  withdrawConsentAction,
} from './family-actions'

const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function Person({ p }: { p: PersonRef }) {
  return (
    <Link className={LINK_INLINE} href={`/admin/jemaat/${p.personId}`}>
      {p.fullName}
    </Link>
  )
}

function KinList(p: { title: string; items: KinView[]; memberId: string; canWrite: boolean }) {
  if (p.items.length === 0) return null
  return (
    <>
      <dt className="font-semibold">{p.title}</dt>
      <dd>
        <ul className="flex flex-col gap-1">
          {p.items.map((k) => (
            <li key={k.edgeId} className="flex flex-wrap items-center gap-2">
              <Person p={k} />
              <span>({SUBTYPE_LABELS[k.subtype] ?? k.subtype})</span>
              {p.canWrite && (
                <form action={removeRelationAction}>
                  <input type="hidden" name="memberId" value={p.memberId} />
                  <input type="hidden" name="edgeId" value={k.edgeId} />
                  <button
                    type="submit"
                    className={ROW_BTN_DANGER}
                    aria-label={`Lepas hubungan dengan ${k.fullName}`}
                  >
                    Lepas
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </dd>
    </>
  )
}

function RefList({ title, items }: { title: string; items: PersonRef[] }) {
  if (items.length === 0) return null
  return (
    <>
      <dt className="font-semibold">{title}</dt>
      <dd className="flex flex-wrap gap-x-3">
        {items.map((p) => (
          <Person key={p.personId} p={p} />
        ))}
      </dd>
    </>
  )
}

/** Kartu keluarga: Ayah/Ibu · Pasangan · Anak · Saudara · Kakek-nenek · Cucu, plus form menautkan. */
export function FamilySection(p: {
  memberId: string
  family: FamilyView
  options: PersonRef[]
  canWrite: boolean
}) {
  const f = p.family
  const empty = f.parents.length + f.children.length + f.spouses.length + f.siblings.length === 0
  return (
    <section
      id="keluarga"
      aria-labelledby="kel"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm"
    >
      <h2 id="kel" className="text-px19 font-extrabold">
        Keluarga
      </h2>
      {empty ? (
        <p>Belum ada hubungan keluarga yang tercatat.</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <KinList
            title="Orang tua"
            items={f.parents}
            memberId={p.memberId}
            canWrite={p.canWrite}
          />
          <KinList title="Pasangan" items={f.spouses} memberId={p.memberId} canWrite={p.canWrite} />
          <KinList title="Anak" items={f.children} memberId={p.memberId} canWrite={p.canWrite} />
          <RefList title="Saudara" items={f.siblings} />
          <RefList title="Kakek/nenek" items={f.grandparents} />
          <RefList title="Cucu" items={f.grandchildren} />
        </dl>
      )}
      {p.canWrite && (
        <form
          action={addRelationAction}
          className="flex flex-col gap-3 rounded-2xl border border-line bg-surface shadow-sm p-5"
        >
          <input type="hidden" name="memberId" value={p.memberId} />
          <h3 className="text-lg font-semibold">Tautkan keluarga</h3>
          {p.options.length === 0 ? (
            <p>Belum ada jemaat lain di cabang ini untuk ditautkan.</p>
          ) : (
            <>
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Orang ini adalah…</span>
                <select name="kind" className={inputClass}>
                  <option value="parent">anak dari (pilih orang tuanya)</option>
                  <option value="child">orang tua dari (pilih anaknya)</option>
                  <option value="spouse">pasangan dari</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Jemaat</span>
                <select name="other" className={inputClass}>
                  {p.options.map((o) => (
                    <option key={o.personId} value={o.personId}>
                      {o.fullName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Jenis hubungan</span>
                <select name="subtype" className={inputClass}>
                  <optgroup label="Orang tua–anak">
                    {PARENT_SUBTYPES.map((s) => (
                      <option key={s} value={s}>
                        {SUBTYPE_LABELS[s]}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Pasangan">
                    {SPOUSE_SUBTYPES.map((s) => (
                      <option key={s} value={s}>
                        {SUBTYPE_LABELS[s]}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold">
                  Tanggal menikah (hanya untuk pasangan, opsional)
                </span>
                <input name="marriedOn" type="date" className={inputClass} />
              </label>
              <button type="submit" className={`${BTN_PRIMARY} self-start`}>
                Tautkan
              </button>
            </>
          )}
        </form>
      )}
    </section>
  )
}

/** Persetujuan per tujuan: aktif/ditarik, dicatat oleh siapa dan caranya; anak lewat orang tua/wali tertaut. */
export function ConsentSection(p: {
  memberId: string
  consents: ConsentView[]
  child: boolean
  guardians: PersonRef[]
  canWrite: boolean
}) {
  const active = new Set(p.consents.filter((c) => !c.withdrawnAt).map((c) => c.purpose))
  const open = CONSENT_PURPOSES.filter((x) => !active.has(x))
  return (
    <section
      id="persetujuan"
      aria-labelledby="set"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm"
    >
      <h2 id="set" className="text-px19 font-extrabold">
        Persetujuan
      </h2>
      <p>
        Tanpa persetujuan, data ini tidak dipakai untuk tujuan tersebut. Persetujuan bisa ditarik
        kapan saja.
      </p>
      {p.consents.length === 0 ? (
        <p>Belum ada persetujuan tercatat.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {p.consents.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold">{PURPOSE_LABELS[c.purpose]}</span>
              <span>
                {c.withdrawnAt ? `Ditarik ${TANGGAL.format(new Date(c.withdrawnAt))}` : 'Aktif'} ·
                diberikan {TANGGAL.format(new Date(c.grantedAt))} (
                {METHOD_LABELS[c.method].toLowerCase()}
                {c.grantedByName ? `, oleh ${c.grantedByName}` : ''})
              </span>
              {p.canWrite && !c.withdrawnAt && (
                <form action={withdrawConsentAction}>
                  <input type="hidden" name="memberId" value={p.memberId} />
                  <input type="hidden" name="consentId" value={c.id} />
                  <button type="submit" className={ROW_BTN}>
                    Tarik
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {p.canWrite &&
        open.length > 0 &&
        (p.child && p.guardians.length === 0 ? (
          <Notice kind="info">
            Anak di bawah 18 tahun: tautkan orang tua atau wali di bagian Keluarga dulu, lalu catat
            persetujuannya di sini.
          </Notice>
        ) : (
          <form
            action={grantConsentAction}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-surface shadow-sm p-5"
          >
            <input type="hidden" name="memberId" value={p.memberId} />
            <h3 className="text-lg font-semibold">Catat persetujuan</h3>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Untuk</span>
              <select name="purpose" className={inputClass}>
                {open.map((x) => (
                  <option key={x} value={x}>
                    {PURPOSE_LABELS[x]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Cara diberikan</span>
              <select name="method" className={inputClass}>
                {CONSENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
            {p.child && (
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Disetujui oleh orang tua/wali</span>
                <select name="grantedBy" className={inputClass}>
                  {p.guardians.map((g) => (
                    <option key={g.personId} value={g.personId}>
                      {g.fullName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button type="submit" className={`${BTN_PRIMARY} self-start`}>
              Catat persetujuan
            </button>
          </form>
        ))}
    </section>
  )
}
