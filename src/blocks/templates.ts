import { newBlock } from './registry'
import type { Block } from './types'

export const TEMPLATE_IDS = ['kosong', 'tentang', 'jadwal', 'anak'] as const
export type TemplateId = (typeof TEMPLATE_IDS)[number]

// Template berisi contoh yang jelas bisa diganti (spec: "sudah berisi contoh"), bukan data nyata.
export const TEMPLATES: Record<
  TemplateId,
  { label: string; title: string; slug: string; blocks: () => Block[] }
> = {
  kosong: {
    label: 'Halaman kosong',
    title: 'Halaman baru',
    slug: 'halaman-baru',
    blocks: () => [newBlock('text')],
  },
  tentang: {
    label: 'Tentang Kami',
    title: 'Tentang Kami',
    slug: 'tentang-kami',
    blocks: () => [
      newBlock('text', {
        heading: 'Siapa kami',
        body: 'Tulis singkat sejarah dan arah pelayanan gereja Anda di sini.\n\nCukup dua atau tiga paragraf.',
      }),
      newBlock('quote', {
        reference: 'Matius 5:14',
        text: 'Kamu adalah terang dunia.',
        attribution: 'TB',
      }),
      newBlock('person', {
        name: 'Nama Gembala',
        role: 'Gembala Sidang',
        bio: 'Perkenalan singkat.',
      }),
      newBlock('guest_card'),
    ],
  },
  jadwal: {
    label: 'Jadwal & Lokasi',
    title: 'Jadwal & Lokasi',
    slug: 'jadwal-lokasi',
    blocks: () => [
      newBlock('text', {
        heading: 'Ibadah kami',
        body: 'Tuliskan jadwal ibadah rutin dan petunjuk menuju gereja.',
      }),
      newBlock('contact', { address: 'Alamat gereja', wa: '', hours: 'Senin–Jumat, 09.00–15.00' }),
      newBlock('whatsapp'),
    ],
  },
  anak: {
    label: 'Pelayanan Anak',
    title: 'Pelayanan Anak',
    slug: 'pelayanan-anak',
    blocks: () => [
      newBlock('text', {
        heading: 'Sekolah Minggu',
        body: 'Jelaskan jam, usia, dan apa yang dipelajari anak-anak.',
      }),
      newBlock('faq', {
        items: [
          { q: 'Anak usia berapa yang bisa ikut?', a: 'Tuliskan rentang usia.' },
          { q: 'Apakah ada pendamping?', a: 'Tuliskan siapa yang mendampingi.' },
        ],
      }),
      newBlock('whatsapp', {
        label: 'Tanya pembina',
        wa: '',
        message: 'Shalom, saya ingin bertanya tentang pelayanan anak.',
      }),
    ],
  },
}

export const isTemplateId = (v: unknown): v is TemplateId => TEMPLATE_IDS.includes(v as TemplateId)
