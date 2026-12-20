import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { masuk } from './helpers'

test('Susun halaman: buat, tambah blok Foto, terbit, tampil publik', async ({ page }) => {
  const slug = `uji-${Date.now()}` // server mock dipakai ulang antar-jalan
  await masuk(page)
  await page.goto('/admin/halaman/baru')
  await page.getByLabel('Judul').fill('Tentang Uji')
  await page.getByLabel(/Alamat halaman/).fill(slug)
  await page.getByRole('button', { name: 'Buat halaman' }).click()
  await expect(page).toHaveURL(/\/admin\/halaman\/[0-9a-f-]{36}/)

  await page.getByText('Tambah bagian').click()
  await page.getByRole('button', { name: 'Foto', exact: true }).click()
  // menambah bagian memuat ulang halaman: tunggu editor Foto sebelum memilih berkas
  await expect(page.getByRole('heading', { name: 'Ubah: Foto' })).toBeVisible()

  const img = await sharp({
    create: { width: 300, height: 200, channels: 3, background: '#a4492e' },
  })
    .png()
    .toBuffer()
  await page.getByLabel(/^Pilih foto/).setInputFiles({
    name: 'foto.png',
    mimeType: 'image/png',
    buffer: img,
  })
  await page.getByLabel(/Deskripsi foto/).fill('Warna terakota')
  await page.getByRole('banner').getByRole('button', { name: 'Simpan draf' }).click()
  await expect(page.locator('img[src^="/media/"]').first()).toBeVisible()

  await page.getByRole('button', { name: /^Terbitkan/ }).click()
  await page.goto(`/${slug}`)
  await expect(page.getByRole('heading', { name: 'Tentang Uji' })).toBeVisible()
  await expect(page.getByAltText('Warna terakota')).toBeVisible()
})
