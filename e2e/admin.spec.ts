import { expect, test } from '@playwright/test'

// Berjalan dengan USE_MOCK_DATA=true (lihat playwright.config.ts): data fiktif, tanpa database.
test('pengurus demo masuk, melihat dasbor, lalu keluar', async ({ page }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/masuk/)

  await page.getByLabel('Nama pengguna atau email').fill('admin')
  await page.getByLabel('Kata sandi').fill('salah-salah-salah')
  await page.getByRole('button', { name: 'Masuk' }).click()
  await expect(page.locator('p[role=alert]')).toContainText('belum tepat')

  await page.getByLabel('Nama pengguna atau email').fill('admin')
  await page.getByLabel('Kata sandi').fill('demo-lit-light-2026')
  await page.getByRole('button', { name: 'Masuk' }).click()
  await expect(page.getByRole('heading', { name: 'Shalom, Admin Demo' })).toBeVisible()
  await expect(page.getByText('Gereja Pelita Kasih (Demo)').first()).toBeVisible()

  await page.getByRole('button', { name: 'Keluar' }).click()
  await expect(page).toHaveURL(/\/admin\/masuk/)
})
