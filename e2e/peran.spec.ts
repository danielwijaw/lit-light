import { expect, test, type Page } from '@playwright/test'
import { masuk } from './helpers'

// Pembatasan per peran dari sudut pandang pengguna (mode mock: akun baru hidup di memori server).
const SANDI_DEMO = 'demo-lit-light-2026'

async function masukSebagai(page: Page, pengguna: string, sandi: string) {
  await page.goto('/admin/masuk')
  await page.getByLabel('Nama pengguna atau email').fill(pengguna)
  await page.getByLabel('Kata sandi').fill(sandi)
  await page.getByRole('button', { name: 'Masuk' }).click()
}

async function buatAkunDenganPeran(page: Page, nama: string, pengguna: string, peran: string) {
  await masuk(page)
  await page.goto('/admin/pengurus')
  await page.getByLabel('Nama lengkap').fill(nama)
  await page.getByLabel('Nama pengguna', { exact: false }).first().fill(pengguna)
  await page.getByRole('button', { name: 'Buat akun' }).click()
  const sandi = (await page.locator('code.select-all').textContent())?.trim() ?? ''
  expect(sandi.length).toBeGreaterThan(8)

  await page.goto('/admin/peran')
  await page
    .getByRole('row', { name: new RegExp(nama) })
    .getByRole('link', { name: /Atur peran/ })
    .click()
  await page.locator('select[name=role]').selectOption(peran)
  await page.getByRole('button', { name: `Beri peran kepada ${nama}` }).click()
  await page.getByRole('button', { name: 'Keluar' }).click()
  return sandi
}

async function gantiSandiPertama(page: Page, sementara: string, baru: string) {
  await expect(page).toHaveURL(/ganti-sandi/)
  await page.locator('input[name=current]').fill(sementara)
  await page.locator('input[name=next]').fill(baru)
  await page.locator('input[name=confirm]').fill(baru)
  await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click()
}

test('Sekretaris: kelola jemaat, tapi tidak keuangan, akun, peran, dan doa', async ({ page }) => {
  await masukSebagai(page, 'sekretaris', SANDI_DEMO)
  await expect(page.getByRole('heading', { name: /Shalom, Sekretaris Demo/ })).toBeVisible()

  await page.goto('/admin/jemaat')
  await expect(page.getByRole('heading', { name: 'Jemaat', exact: true })).toBeVisible()

  for (const [url, judul] of [
    ['/admin/pengurus', 'Akun pengurus'],
    ['/admin/peran', 'Peran pengurus'],
    ['/admin/doa', 'Permohonan doa'],
    ['/admin/cabang', 'Cabang'],
    ['/admin/profil', 'Profil gereja'],
  ] as const) {
    await page.goto(url)
    await expect(page.getByRole('heading', { name: judul, exact: true })).toBeVisible()
    await expect(page.locator('main')).toContainText(/hanya untuk Admin Gereja|belum diizinkan/)
  }

  await page.goto('/admin/keuangan')
  await expect(page.locator('main')).toContainText('belum diizinkan melihat keuangan')
})

test('Bendahara: keuangan terbuka, data jemaat dan akun tertutup', async ({ page }) => {
  const sementara = await buatAkunDenganPeran(page, 'Bendahara Uji', 'bendahara.uji', 'treasurer')
  await masukSebagai(page, 'bendahara.uji', sementara)
  await gantiSandiPertama(page, sementara, 'sandi-bendahara-baru-1')
  await expect(page.getByRole('heading', { name: /Shalom, Bendahara Uji/ })).toBeVisible()

  await page.goto('/admin/keuangan')
  await expect(page.locator('main')).not.toContainText('belum diizinkan melihat keuangan')

  await page.goto('/admin/jemaat')
  await expect(page.locator('main')).toContainText('belum diizinkan melihat data jemaat')
  await page.goto('/admin/pengurus')
  await expect(page.locator('main')).toContainText('hanya untuk Admin Gereja')
})

test('Gembala: doa dan jemaat terbuka, keuangan dan akun tertutup', async ({ page }) => {
  const sementara = await buatAkunDenganPeran(page, 'Gembala Uji', 'gembala.uji', 'pastor')
  await masukSebagai(page, 'gembala.uji', sementara)
  await gantiSandiPertama(page, sementara, 'sandi-gembala-baru-1')
  await expect(page.getByRole('heading', { name: /Shalom, Gembala Uji/ })).toBeVisible()

  await page.goto('/admin/doa')
  await expect(page.locator('main')).not.toContainText('belum diizinkan membaca permohonan doa')
  await page.goto('/admin/jemaat')
  await expect(page.locator('main')).not.toContainText('belum diizinkan melihat data jemaat')

  await page.goto('/admin/keuangan')
  await expect(page.locator('main')).toContainText('belum diizinkan melihat keuangan')
  await page.goto('/admin/peran')
  await expect(page.locator('main')).toContainText('hanya untuk Admin Gereja')
})

test('tanpa sesi, halaman pengurus mengarahkan ke masuk', async ({ page }) => {
  for (const url of ['/admin', '/admin/jemaat', '/admin/keuangan', '/admin/pengurus']) {
    await page.goto(url)
    await expect(page).toHaveURL(/\/admin\/masuk/)
  }
})
