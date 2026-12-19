import { expect, type Page } from '@playwright/test'

/** Masuk sebagai pengurus demo (mode mock). */
export async function masuk(page: Page) {
  await page.goto('/admin/masuk')
  await page.getByLabel('Nama pengguna atau email').fill('admin')
  await page.getByLabel('Kata sandi').fill('demo-lit-light-2026')
  await page.getByRole('button', { name: 'Masuk' }).click()
  await expect(page.getByRole('heading', { name: /Shalom/ })).toBeVisible()
}
