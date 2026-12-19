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
  // Penyerahan Anak meminta data anak (D-73)
  await page.getByRole('link', { name: 'Penyerahan Anak' }).click()
  await expect(page.getByRole('heading', { name: 'Penyerahan Anak' })).toBeVisible()
  await page.getByLabel('Nama Bapak/Ibu').fill('Pengaju Uji')
  await page.getByLabel('Nomor WhatsApp').fill('081234567890')
  await page.getByLabel('Nama lengkap anak').fill('Anak Uji')
  await page.getByLabel('Tanggal lahir anak').fill('2024-03-09')
  await page.getByLabel(/Saya setuju data ini dipakai/).check()
  await page.getByRole('button', { name: /Kirim/ }).click()

  await expect(page).toHaveURL(/\/ajukan\/status\/[^/?]+\?baru=1/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // data pribadi tidak boleh ada di URL
  expect(page.url()).not.toContain('Pengaju')
  expect(page.url()).not.toContain('Anak Uji')
  expect(page.url()).not.toContain('0812')

  // pengurus diberi tahu lewat notifikasi internal: hanya jenisnya, tanpa isi pengajuan
  await masuk(page)
  await page.goto('/admin/notifikasi')
  await expect(page.getByText('Ada pengajuan layanan baru').first()).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('Pengaju Uji')
  await page.getByRole('button', { name: 'Tandai semua sudah dibaca (1)' }).click()
  await expect(page.getByText('Belum dibaca')).toHaveCount(0)
})
