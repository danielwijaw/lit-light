import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { masuk } from './helpers'

// WCAG 2.2 AA otomatis (axe). Menangkap sebagian masalah saja; cek manual tetap perlu (docs/design.md).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function audit(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.length}× ${v.nodes[0]?.target.join(' ')}`)
}

const PUBLIK = ['/', '/pertama-kali', '/keuangan', '/ajukan', '/komsel', '/renungan', '/warta']
const ADMIN = [
  '/admin',
  '/admin/minggu',
  '/admin/profil',
  '/admin/persiapan?langkah=2',
  '/admin/halaman',
]

for (const width of [1280, 390]) {
  test.describe(`lebar ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const path of PUBLIK)
      test(`publik ${path}`, async ({ page }) => {
        expect(await audit(page, path)).toEqual([])
      })

    test('admin', async ({ page }) => {
      await masuk(page)
      for (const path of ADMIN) expect(await audit(page, path), path).toEqual([])
    })
  })
}

test('target sentuh tombol dan tautan utama ≥ 44px di HP', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('/pertama-kali')
  const kecil = await page.$$eval(
    'main a, main button, main input:not([type=hidden]):not([name=website]), main select',
    (els) =>
      els
        .filter((e) => {
          // kotak centang kecil boleh bila labelnya (area ketuk) cukup besar
          const r = (e.closest('label') ?? e).getBoundingClientRect()
          return r.width > 0 && r.height > 0 && r.height < 44 && !e.closest('.sr-only')
        })
        .map((e) => e.outerHTML.slice(0, 80)),
  )
  expect(kecil).toEqual([])
})
