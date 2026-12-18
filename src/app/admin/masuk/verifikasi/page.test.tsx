import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../actions', () => ({ verifyMfaAction: () => {} }))

import VerifikasiPage from './page'

describe('/admin/masuk/verifikasi', () => {
  it('form kode; galat menampilkan pesan', async () => {
    const ok = renderToStaticMarkup(await VerifikasiPage({ searchParams: Promise.resolve({}) }))
    expect(ok).toContain('Kode verifikasi')
    expect(ok).not.toContain('role="alert"')
    const bad = renderToStaticMarkup(
      await VerifikasiPage({ searchParams: Promise.resolve({ galat: '1' }) }),
    )
    expect(bad).toContain('belum tepat')
  })
})
