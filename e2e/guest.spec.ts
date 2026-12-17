import { expect, test } from '@playwright/test'

// Berjalan di mode mock (USE_MOCK_DATA=true). Belum dijalankan: browser Playwright belum terpasang.
test('tamu mengisi kartu tamu dari beranda', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Baru pertama kali/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: /pertama kali datang/i })).toBeVisible()

  await page.getByLabel('Nama panggilan').fill('Tamu Uji')
  await page.getByLabel(/Saya setuju data ini disimpan/).check()
  await page.getByRole('button', { name: 'Kirim kartu tamu' }).click()

  await expect(page.getByRole('status')).toContainText('Terima kasih')
  // data pribadi tidak boleh ada di URL
  expect(page.url()).not.toContain('Tamu')
})
