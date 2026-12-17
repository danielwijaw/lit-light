import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('./actions', () => ({ searchMembersAction: vi.fn() }))
import { MemberSearch } from './MemberSearch'

it('keadaan awal: kotak cari tanpa hasil atau pesan', () => {
  const html = renderToStaticMarkup(<MemberSearch />)
  expect(html).toContain('role="search"')
  expect(html).toContain('name="q"')
  expect(html).not.toContain('Tidak ada yang cocok')
})
