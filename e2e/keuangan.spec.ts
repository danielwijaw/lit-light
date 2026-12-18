import { expect, test } from '@playwright/test'

test('halaman Keuangan publik: laporan dan cara memberi tanpa login', async ({ page }) => {
  await page.goto('/keuangan')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Keuangan dan persembahan' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: /Cara memberi/ })).toBeVisible()
  await expect(page).not.toHaveURL(/masuk/)
})
