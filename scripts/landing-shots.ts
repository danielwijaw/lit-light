// Mengambil tangkapan layar NYATA dari aplikasi mode demo (data fiktif) untuk landing page → public/landing/*.webp.
// Pakai: jalankan aplikasi demo (USE_MOCK_DATA=true, `pnpm build && pnpm start -p 3100`), lalu
//   node scripts/landing-shots.ts http://localhost:3100
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const base = process.argv[2] ?? 'http://localhost:3100'
const out = new URL('../public/landing/', import.meta.url).pathname

const browser = await chromium.launch()

async function save(name: string, png: Buffer, width: number) {
  const meta = await sharp(png).resize({ width }).webp({ quality: 82 }).toFile(`${out}${name}.webp`)
  console.log(name, `${meta.width}x${meta.height}`)
}

// Ponsel: lebar 390 px, skala 2, hanya bagian atas halaman supaya terbaca.
const phone = await browser.newContext({
  viewport: { width: 390, height: 900 },
  deviceScaleFactor: 2,
})
const p = await phone.newPage()
for (const [name, path, height] of [
  ['hp-beranda', '/', 1500],
  ['hp-pertama-kali', '/pertama-kali', 1500],
  ['hp-warta', '/warta', 1500],
] as const) {
  await p.goto(`${base}${path}`)
  await p.waitForLoadState('networkidle')
  await save(name, await p.screenshot({ clip: { x: 0, y: 0, width: 390, height } }), 780)
}

// Kartu ayat 9:16 dari renungan demo pertama yang punya kartu.
await p.goto(`${base}/renungan`)
const hrefs = await p.$$eval('a[href^="/renungan/"]', (as) =>
  as.map((a) => a.getAttribute('href')!),
)
for (const href of [...new Set(hrefs)]) {
  const r = await p.request.get(`${base}${href}/kartu`)
  if (r.ok()) {
    await save('kartu-ayat', Buffer.from(await r.body()), 540)
    break
  }
}

// Layar lebar: papan tayang dan wizard Siapkan Minggu (login demo).
const wide = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1.5,
})
const w = await wide.newPage()
await w.goto(`${base}/tayang`)
await w.waitForLoadState('networkidle')
await save('layar-tayang', await w.screenshot(), 1200)

await w.setViewportSize({ width: 1280, height: 800 })
await w.goto(`${base}/admin/masuk`)
await w.getByLabel('Nama pengguna atau email').fill('admin')
await w.getByLabel('Kata sandi').fill('demo-lit-light-2026')
await w.getByRole('button', { name: 'Masuk' }).click()
await w.waitForURL('**/admin')
await w.goto(`${base}/admin/minggu`)
await w.waitForLoadState('networkidle')
await save('admin-minggu', await w.screenshot(), 1400)

await browser.close()
