import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { masuk } from './helpers'

test('wizard Persiapan situs: nama, logo, saran warna, sampai selesai', async ({ page }) => {
  await masuk(page)
  await page.goto('/admin/persiapan?langkah=1')
  await expect(page.getByRole('heading', { name: 'Siapa nama gereja Anda?' })).toBeVisible()

  const logo = await sharp({
    create: { width: 200, height: 200, channels: 3, background: '#1f5f7a' },
  })
    .png()
    .toBuffer()
  await page
    .locator('input[name="logo"]')
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: logo })
  await page.getByRole('button', { name: 'Simpan & lanjut' }).click()

  await expect(page.getByRole('heading', { name: 'Pilih warna situs gereja' })).toBeVisible()
  await page.getByRole('button', { name: 'Ambil dari logo' }).click()
  await expect(page.getByRole('status')).toContainText('Saran dari logo: Laut')
  await page.getByRole('button', { name: 'Simpan & lanjut' }).click()

  // jadwal ibadah, alamat, persembahan: tunggu tiap langkah (aksi berjalan lewat JS) sebelum lanjut
  for (const n of [3, 4]) {
    await expect(page).toHaveURL(new RegExp(`langkah=${n}`))
    await page.getByRole('button', { name: 'Simpan & lanjut' }).click()
  }
  await expect(page).toHaveURL(/langkah=5/)
  await page.getByRole('button', { name: 'Selesai' }).click()
  await expect(page).toHaveURL(/\/admin(\?|$)/)

  // logo yang diunggah tampil di header publik dan dilayani sebagai WebP
  await page.goto('/')
  const src = await page.locator('header img[src^="/media/"]').first().getAttribute('src')
  expect(src).toMatch(/^\/media\/[0-9a-f-]{36}$/)
  const r = await page.request.get(src!)
  expect(r.headers()['content-type']).toBe('image/webp')
})

test('logo SVG ditolak dengan pesan jelas', async ({ page }) => {
  await masuk(page)
  await page.goto('/admin/profil')
  await page.locator('input[name="logo"]').setInputFiles({
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
  })
  await page
    .getByRole('button', { name: /Simpan/ })
    .first()
    .click()
  await expect(page.locator('p[role=alert]')).toContainText('SVG tidak diterima')
})
