import { expect, test } from '@playwright/test'
import { masuk } from './helpers'

test('jemaat mengajukan layanan tanpa akun dan melihat status', async ({ page }) => {
  // pengurus membuka satu layanan (demo belum punya jenis layanan)
  await masuk(page)
  await page.goto('/admin/layanan')
  await page.getByRole('button', { name: /Tambahkan contoh layanan/ }).click()
  // aksi berjalan lewat JS: tunggu contoh layanan benar-benar muncul sebelum keluar
  await expect(page.locator('main li summary').first()).toBeVisible()
  await page.context().clearCookies()

  await page.goto('/ajukan')
  await page.getByLabel('Nama Bapak/Ibu').fill('Pengaju Uji')
  await page.getByLabel('Nomor WhatsApp').fill('081234567890')
  await page.getByLabel(/Saya setuju data ini dipakai/).check()
  await page.getByRole('button', { name: /Kirim/ }).click()

  await expect(page).toHaveURL(/\/ajukan\/status\/[^/?]+\?baru=1/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // data pribadi tidak boleh ada di URL
  expect(page.url()).not.toContain('Pengaju')
  expect(page.url()).not.toContain('0812')
})
