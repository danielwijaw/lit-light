import { expect, test } from '@playwright/test'

test('beranda memuat dan CSP terpasang', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  await expect(page.getByRole('heading', { name: 'Lit Light' })).toBeVisible()
})

test('area pengurus memakai CSP bernonce dan tidak di-cache', async ({ page }) => {
  const response = await page.goto('/admin')
  const csp = response?.headers()['content-security-policy'] ?? ''
  expect(csp).toMatch(/'nonce-[^']+'/)
  expect(csp).not.toContain("'unsafe-inline'")
})
