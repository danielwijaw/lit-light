import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const currentDevice = vi.fn()
const clearDeviceCookie = vi.fn()
const setDeviceCookie = vi.fn()
const d = vi.hoisted(() => ({
  addBlockout: vi.fn(),
  removeBlockout: vi.fn(),
  revokeSelf: vi.fn(),
  listBlockouts: vi.fn(),
  peekLink: vi.fn(),
  hasDevicePush: vi.fn(),
  saveDevicePush: vi.fn(),
  removeDevicePush: vi.fn(),
  redeemLink: vi.fn(),
}))
const respondAssignment = vi.fn()
const requestSwap = vi.fn()
const pushConfig = vi.fn()
vi.mock('@/lib/push/send', () => ({ pushConfig: () => pushConfig() }))
vi.mock('@/components/SayaPush', () => ({ SayaPush: () => 'PUSH-WIDGET' }))
const listMemberAssignments = vi.fn()
const getMember = vi.fn()
vi.mock('@/lib/devices/cookie', () => ({
  currentDevice: () => currentDevice(),
  clearDeviceCookie: () => clearDeviceCookie(),
  setDeviceCookie: (t: string) => setDeviceCookie(t),
}))
vi.mock('@/lib/data/devices', () =>
  Object.fromEntries(Object.entries(d).map(([k, f]) => [k, (...a: unknown[]) => f(...a)])),
)
vi.mock('@/lib/data/ministry', () => ({
  respondAssignment: (...a: unknown[]) => respondAssignment(...a),
  requestSwap: (...a: unknown[]) => requestSwap(...a),
  listMemberAssignments: (...a: unknown[]) => listMemberAssignments(...a),
}))
vi.mock('@/lib/data/members', () => ({ getMember: (...a: unknown[]) => getMember(...a) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { SambungContent } from '@/components/SambungContent'
import { SayaContent } from '@/components/SayaContent'
import { connectDeviceAction } from '@/app/tautan/[token]/actions'
import {
  addBlockoutAction,
  disconnectAction,
  removeBlockoutAction,
  removeDevicePushAction,
  requestSwapAction,
  respondAction,
  saveDevicePushAction,
} from './actions'

const A = '33333333-3333-4333-8333-333333333333'
const TOKEN = 'a'.repeat(43)
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const isoIn = (days: number) =>
  new Date(Date.now() + 7 * 3600_000 + days * 86_400_000).toISOString().slice(0, 10)

beforeEach(() => {
  for (const f of [
    currentDevice,
    clearDeviceCookie,
    setDeviceCookie,
    respondAssignment,
    listMemberAssignments,
    getMember,
    ...Object.values(d),
  ])
    f.mockReset()
  currentDevice.mockResolvedValue({ id: 'dev1', memberId: 'm1', branchId: 'b1' })
  pushConfig.mockReturnValue(null)
  d.hasDevicePush.mockResolvedValue(false)
})

describe('menyambungkan HP', () => {
  it('membuka tautan hanya memeriksa (tidak memakai); tombol memakai dan menyetel cookie', async () => {
    d.peekLink.mockResolvedValue(true)
    const html = renderToStaticMarkup(await SambungContent({ token: TOKEN }))
    expect(html).toContain('Sambungkan HP ini')
    expect(html).toContain(`value="${TOKEN}"`)
    expect(d.redeemLink).not.toHaveBeenCalled()
    d.redeemLink.mockResolvedValue('device-token')
    await expect(connectDeviceAction(form({ token: TOKEN }))).rejects.toThrow(
      'REDIRECT:/saya?ok=tersambung',
    )
    expect(setDeviceCookie).toHaveBeenCalledWith('device-token')
  })
  it('tautan tak berlaku / bentuk salah / sudah dipakai', async () => {
    d.peekLink.mockResolvedValue(false)
    expect(renderToStaticMarkup(await SambungContent({ token: TOKEN }))).toContain(
      'sudah tidak berlaku',
    )
    await expect(connectDeviceAction(form({ token: 'ngawur' }))).rejects.toThrow('galat=tautan')
    d.redeemLink.mockResolvedValue(null)
    await expect(connectDeviceAction(form({ token: TOKEN }))).rejects.toThrow('galat=tautan')
    expect(setDeviceCookie).not.toHaveBeenCalled()
  })
})

describe('aksi dari HP tersambung', () => {
  it('tanpa perangkat → galat=perangkat untuk setiap aksi', async () => {
    currentDevice.mockResolvedValue(null)
    await expect(respondAction(form({ id: A, status: 'accepted' }))).rejects.toThrow(
      'galat=perangkat',
    )
    await expect(addBlockoutAction(form({ date: isoIn(3) }))).rejects.toThrow('galat=perangkat')
    await expect(removeBlockoutAction(form({ date: isoIn(3) }))).rejects.toThrow('galat=perangkat')
    expect(respondAssignment).not.toHaveBeenCalled()
  })
  it('menjawab jadwal memakai jemaat dari perangkat, bukan dari isian', async () => {
    respondAssignment.mockResolvedValue(true)
    await expect(
      respondAction(form({ id: A, status: 'declined', memberId: 'orang-lain' })),
    ).rejects.toThrow('ok=declined')
    expect(respondAssignment).toHaveBeenCalledWith(
      'm1',
      A,
      'declined',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    )
    await expect(respondAction(form({ id: 'x', status: 'accepted' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(respondAction(form({ id: A, status: 'hadir' }))).rejects.toThrow('galat=isian')
    respondAssignment.mockResolvedValue(false)
    await expect(respondAction(form({ id: A, status: 'accepted' }))).rejects.toThrow('galat=jadwal')
  })
  it('tanggal berhalangan: hari ini..1 tahun; di luar itu ditolak; hapus', async () => {
    d.addBlockout.mockResolvedValue(true)
    await expect(addBlockoutAction(form({ date: isoIn(3) }))).rejects.toThrow('ok=berhalangan')
    expect(d.addBlockout).toHaveBeenCalledWith('m1', isoIn(3))
    for (const bad of [isoIn(-1), isoIn(400), '2026-02-30', ''])
      await expect(addBlockoutAction(form({ date: bad }))).rejects.toThrow('galat=tanggal')
    await expect(removeBlockoutAction(form({ date: isoIn(3) }))).rejects.toThrow('ok=dibuka')
    expect(d.removeBlockout).toHaveBeenCalledWith('m1', isoIn(3))
    await expect(removeBlockoutAction(form({ date: 'x' }))).rejects.toThrow('galat=tanggal')
  })
  it('putuskan: mencabut perangkat dan cookie; tanpa perangkat tetap membersihkan cookie', async () => {
    await expect(disconnectAction()).rejects.toThrow('ok=putus')
    expect(d.revokeSelf).toHaveBeenCalledWith('dev1')
    expect(clearDeviceCookie).toHaveBeenCalled()
    currentDevice.mockResolvedValue(null)
    d.revokeSelf.mockClear()
    await expect(disconnectAction()).rejects.toThrow('ok=putus')
    expect(d.revokeSelf).not.toHaveBeenCalled()
  })
})

describe('halaman /saya', () => {
  const member = { fullName: 'Budi Santoso', nickname: '', archive: null, anonymizedAt: null }
  it('belum tersambung / jemaat diarsipkan atau dianonimkan → petunjuk, tanpa data', async () => {
    currentDevice.mockResolvedValue(null)
    expect(renderToStaticMarkup(await SayaContent({ galat: 'tautan' }))).toContain(
      'belum tersambung',
    )
    currentDevice.mockResolvedValue({ id: 'd', memberId: 'm1', branchId: 'b1' })
    for (const m of [
      null,
      { ...member, archive: { on: 'x', reason: 'pindah' } },
      { ...member, anonymizedAt: 'x' },
    ]) {
      getMember.mockResolvedValue(m)
      const html = renderToStaticMarkup(await SayaContent({}))
      expect(html).toContain('belum tersambung')
      expect(html).not.toContain('Budi')
    }
  })
  it('menampilkan jadwal, jawaban, tanggal berhalangan; sapaan memakai panggilan atau nama depan', async () => {
    getMember.mockResolvedValue(member)
    listMemberAssignments.mockResolvedValue([
      {
        id: A,
        roleName: 'Singer',
        serviceDate: '2026-12-20',
        status: 'pending',
        swapRequested: false,
      },
      {
        id: 'b',
        roleName: 'Kolektan',
        serviceDate: '2026-12-27',
        status: 'swapped',
        swapRequested: false,
      },
    ])
    d.listBlockouts.mockResolvedValue(['2027-01-03'])
    let html = renderToStaticMarkup(await SayaContent({ ok: 'accepted' }))
    expect(html).toContain('Shalom, Budi')
    expect(html).not.toContain('Santoso')
    expect(html).toContain('Singer')
    expect(html).toContain('Minggu, 20 Desember 2026 · Belum konfirmasi')
    expect(html).toContain('Ditukar')
    expect(html.match(/>Bersedia</g)).toHaveLength(1) // jadwal yang sudah ditukar tanpa tombol
    expect(html).toContain('Minggu, 3 Januari 2027')
    expect(html).toContain('Terima kasih, jawaban Anda tersimpan.')
    expect(listMemberAssignments).toHaveBeenCalledWith(
      'm1',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    )
    getMember.mockResolvedValue({ ...member, nickname: 'Bud' })
    listMemberAssignments.mockResolvedValue([])
    d.listBlockouts.mockResolvedValue([])
    html = renderToStaticMarkup(await SayaContent({ galat: 'jadwal' }))
    expect(html).toContain('Shalom, Bud')
    expect(html).toContain('Belum ada jadwal')
    expect(html).toContain('tidak dapat diubah lagi')
  })
})

describe('tukar & pengingat', () => {
  const sub = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
    keys: { p256dh: 'AAAA', auth: 'BBBB' },
  }
  it('minta ditukar memakai jemaat dari perangkat; ditolak bila bukan miliknya', async () => {
    requestSwap.mockResolvedValue(true)
    await expect(requestSwapAction(form({ id: A, memberId: 'orang-lain' }))).rejects.toThrow(
      'ok=tukar',
    )
    expect(requestSwap).toHaveBeenCalledWith('m1', A, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
    await expect(requestSwapAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    requestSwap.mockResolvedValue(false)
    await expect(requestSwapAction(form({ id: A }))).rejects.toThrow('galat=jadwal')
    currentDevice.mockResolvedValue(null)
    await expect(requestSwapAction(form({ id: A }))).rejects.toThrow('galat=perangkat')
  })
  it('simpan/matikan pengingat: hanya perangkat tertaut, endpoint harus push service dikenal', async () => {
    expect(await saveDevicePushAction(sub)).toEqual({ ok: true })
    expect(d.saveDevicePush).toHaveBeenCalledWith('dev1', {
      endpoint: sub.endpoint,
      p256dh: 'AAAA',
      auth: 'BBBB',
    })
    expect(await saveDevicePushAction({ ...sub, endpoint: 'https://evil.example/x' })).toEqual({
      ok: false,
      error: 'isian',
    })
    expect(await saveDevicePushAction(null)).toEqual({ ok: false, error: 'isian' })
    expect(await removeDevicePushAction()).toEqual({ ok: true })
    expect(d.removeDevicePush).toHaveBeenCalledWith('dev1')
    currentDevice.mockResolvedValue(null)
    expect(await saveDevicePushAction(sub)).toEqual({ ok: false, error: 'perangkat' })
    expect(await removeDevicePushAction()).toEqual({ ok: false, error: 'perangkat' })
  })
  it('halaman: tombol tukar / status permintaan; bagian pengingat hanya bila push aktif', async () => {
    getMember.mockResolvedValue({
      fullName: 'Budi',
      nickname: '',
      archive: null,
      anonymizedAt: null,
    })
    d.listBlockouts.mockResolvedValue([])
    listMemberAssignments.mockResolvedValue([
      {
        id: A,
        roleName: 'Singer',
        serviceDate: '2026-12-20',
        status: 'pending',
        swapRequested: false,
      },
      {
        id: 'b',
        roleName: 'Kolektan',
        serviceDate: '2026-12-27',
        status: 'accepted',
        swapRequested: true,
      },
      {
        id: 'c',
        roleName: 'Musik',
        serviceDate: '2027-01-03',
        status: 'swapped',
        swapRequested: false,
      },
    ])
    let html = renderToStaticMarkup(await SayaContent({ ok: 'tukar' }))
    expect(html.match(/Minta ditukar/g)).toHaveLength(1)
    expect(html).toContain('Permintaan tukar sudah dikirim')
    expect(html).toContain('Permintaan tukar terkirim')
    expect(html).not.toContain('PUSH-WIDGET')
    pushConfig.mockReturnValue({ publicKey: 'pub' })
    html = renderToStaticMarkup(await SayaContent({}))
    expect(html).toContain('Pengingat jadwal')
    expect(html).toContain('PUSH-WIDGET')
  })
})
