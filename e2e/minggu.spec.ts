import { expect, test } from '@playwright/test'
import { masuk } from './helpers'

test('Siapkan Minggu: isi sekali, lanjut tiap langkah, terbit', async ({ page }) => {
  await masuk(page)
  await page.goto('/admin/minggu')
  await expect(page.getByText(/Langkah 1 dari 6/)).toBeVisible()
  await page.getByLabel(/Nama minggu/).fill('Minggu Uji E2E')
  await page.getByRole('button', { name: /^Lanjut ke/ }).click()

  for (const n of [2, 3, 4, 5]) {
    await expect(page.getByText(new RegExp(`Langkah ${n} dari 6`))).toBeVisible()
    await page.getByRole('button', { name: /^Lanjut ke/ }).click()
  }
  await expect(page.getByText(/Langkah 6 dari 6/)).toBeVisible()
  await page.getByRole('button', { name: /^Terbitkan/ }).click()

  await expect(page).toHaveURL(/\/admin\/minggu\/terbit/)
  await page.goto('/')
  await expect(page.getByText('Minggu Uji E2E').first()).toBeVisible()
})
