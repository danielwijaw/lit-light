import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  applyOp,
  BLOCK_TYPES,
  BLOCKS,
  blocksFromForm,
  looseBlocks,
  MAX_BLOCKS,
  newBlock,
  parseBlocks,
} from './registry'
import { isTemplateId, TEMPLATE_IDS, TEMPLATES } from './templates'
import { youtubeId } from './youtube/schema'

const render = (type: string, props: unknown) => {
  const { Render } = BLOCKS[type]
  return renderToStaticMarkup(<Render props={BLOCKS[type].schema.parse(props)} />)
}
const editor = (type: string, props: unknown) => {
  const { Editor } = BLOCKS[type]
  return renderToStaticMarkup(<Editor prefix="b0_" props={props} />)
}

describe('katalog blok', () => {
  it('sembilan blok; tidak ada blok persembahan', () => {
    expect(BLOCK_TYPES).toEqual([
      'text',
      'photo',
      'quote',
      'youtube',
      'whatsapp',
      'guest_card',
      'person',
      'faq',
      'contact',
    ])
    expect(BLOCK_TYPES.join()).not.toMatch(/giving|persembahan/)
  })
  it('setiap blok: editor dengan nama berprefiks dan isian bawaan dapat dirender', () => {
    for (const type of BLOCK_TYPES) {
      const html = editor(type, BLOCKS[type].defaults)
      expect(html).toContain('name="b0_')
    }
  })
})

describe('Render', () => {
  it('foto: gambar dari /media dengan ukuran dan teks alternatif; tiga tampilan; id harus uuid', () => {
    const base = {
      mediaId: '11111111-1111-4111-8111-111111111111',
      width: 800,
      height: 600,
      alt: 'Jemaat berkumpul',
      caption: 'Natal 2025',
      layout: 'atas',
    }
    const atas = render('photo', base)
    expect(atas).toContain('src="/media/11111111-1111-4111-8111-111111111111"')
    expect(atas).toContain('alt="Jemaat berkumpul"')
    expect(atas).toContain('width="800"')
    expect(atas).toContain('Natal 2025')
    expect(render('photo', { ...base, layout: 'samping', caption: '' })).toContain('sm:w-1/2')
    expect(render('photo', { ...base, layout: 'penuh' })).toContain('aspect-[16/9]')
    for (const bad of [{ mediaId: 'x' }, { alt: '' }, { width: 0 }, { layout: 'x' }])
      expect(BLOCKS.photo.schema.safeParse({ ...base, ...bad }).success).toBe(false)
    expect(BLOCKS.photo.fromForm((f) => ({ width: '10', layout: '' })[f] ?? '')).toMatchObject({
      width: 10,
      layout: 'atas',
    })
    const ed = editor('photo', { ...base })
    expect(ed).toContain('name="b0_file"')
    expect(ed).toContain('Ganti foto')
    expect(ed).toContain('name="b0_mediaId"')
    expect(editor('photo', BLOCKS.photo.defaults)).toContain('Pilih foto')
  })
  it('teks: paragraf, judul; HTML mentah di-escape', () => {
    const html = render('text', { heading: 'Judul', body: 'A\n\n<script>alert(1)</script>' })
    expect(html).toContain('<h2')
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>')
    expect(html.match(/<p /g)).toHaveLength(2)
  })
  it('teks tanpa judul', () => {
    expect(render('text', { heading: '', body: 'Halo' })).not.toContain('<h2')
  })
  it('kutipan', () => {
    const html = render('quote', { reference: 'Yoh 1:5', text: 'Terang', attribution: 'TB' })
    expect(html).toContain('<blockquote')
    expect(html).toContain('(TB)')
    expect(
      render('quote', { reference: 'Yoh 1:5', text: 'Terang', attribution: '' }),
    ).not.toContain('(')
  })
  it('youtube: tautan aman, bukan iframe', () => {
    const html = render('youtube', { title: '', videoId: 'dQw4w9WgXcQ' })
    expect(html).toContain('href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('Tonton video')
    expect(html).not.toContain('iframe')
    expect(render('youtube', { title: 'Natal', videoId: 'dQw4w9WgXcQ' })).toContain('Natal')
  })
  it('whatsapp: pesan di-encode', () => {
    const html = render('whatsapp', {
      label: 'Tanya',
      wa: '628123456789',
      message: 'Shalom & salam',
    })
    expect(html).toContain('https://wa.me/628123456789?text=Shalom%20%26%20salam')
    expect(render('whatsapp', { label: 'Tanya', wa: '628123456789', message: '' })).toContain(
      'wa.me/628123456789"',
    )
  })
  it('kartu tamu, pelayan, faq, kontak', () => {
    expect(render('guest_card', BLOCKS.guest_card.defaults)).toContain('/pertama-kali#kartu-tamu')
    expect(render('guest_card', { heading: 'H', body: '' })).not.toContain('undefined')
    expect(render('person', { name: 'Pdt. A', role: 'Gembala', bio: 'Bio' })).toContain('Gembala')
    expect(render('person', { name: 'Pdt. A', role: '', bio: '' })).toContain('Pdt. A')
    // foto gembala: opsional, di kanan, teks alternatif dari nama; blok lama tanpa kolom foto tetap sah
    const pid = '11111111-1111-4111-8111-111111111111'
    const withPhoto = render('person', {
      name: 'Pdt. A',
      role: '',
      bio: '',
      photoMediaId: pid,
      photoWidth: 400,
      photoHeight: 500,
    })
    expect(withPhoto).toContain(`src="/media/${pid}"`)
    expect(withPhoto).toContain('alt="Foto Pdt. A"')
    expect(render('person', { name: 'Pdt. A', role: '', bio: '' })).not.toContain('<img')
    const get = (m: Record<string, string>) => (f: string) => m[f] ?? ''
    expect(
      BLOCKS.person.fromForm(
        get({ name: 'A', photoMediaId: pid, photoWidth: '4', photoHeight: '5' }),
      ),
    ).toMatchObject({ photoMediaId: pid, photoWidth: 4, photoHeight: 5 })
    expect(
      BLOCKS.person.fromForm(get({ name: 'A', photoMediaId: pid, removePhoto: 'on' })),
    ).toMatchObject({ photoMediaId: '', photoWidth: 0 })
    const ed = editor('person', { name: 'A', role: '', bio: '', photoMediaId: pid })
    expect(ed).toContain('Hapus foto')
    expect(ed).toContain('Ganti foto')
    expect(editor('person', { name: 'A', role: '', bio: '' })).not.toContain('Hapus foto')
    expect(render('faq', { items: [{ q: 'Q?', a: 'A.' }] })).toContain('<summary')
    const c = render('contact', { address: 'Jl. X', wa: '628123456789', hours: 'Senin' })
    expect(c).toContain('Jl. X')
    expect(c).toContain('wa.me/628123456789')
    expect(render('contact', { address: '', wa: '', hours: '' })).not.toContain('wa.me')
  })
})

describe('fromForm / validasi', () => {
  const fd = (o: Record<string, string>) => {
    const f = new FormData()
    for (const [k, v] of Object.entries(o)) f.set(k, v)
    return f
  }
  it('youtubeId dari berbagai bentuk tautan, selain itu kosong', () => {
    const id = 'dQw4w9WgXcQ'
    expect(youtubeId(`https://www.youtube.com/watch?v=${id}&t=3`)).toBe(id)
    expect(youtubeId(`https://youtu.be/${id}`)).toBe(id)
    expect(youtubeId(`https://m.youtube.com/live/${id}`)).toBe(id)
    expect(youtubeId(`https://youtube.com/shorts/${id}`)).toBe(id)
    expect(youtubeId(`https://youtube.com/embed/${id}`)).toBe(id)
    expect(youtubeId('https://youtube.com/watch')).toBe('')
    expect(youtubeId('https://evil.test/watch?v=' + id)).toBe('')
    expect(youtubeId('javascript:alert(1)')).toBe('')
    expect(youtubeId('bukan url')).toBe('')
    expect(youtubeId('https://youtu.be/pendek')).toBe('')
  })
  it('blocksFromForm memetakan blok, tanda sembunyi, id, dan menolak isian salah', () => {
    const r = blocksFromForm(
      fd({
        count: '5',
        b0_type: 'text',
        b0_id: 'id-0',
        b0_heading: 'H',
        b0_body: 'B',
        b0_hidden: 'on',
        b1_type: 'whatsapp',
        b1_label: 'Tanya',
        b1_wa: '0812-3456-789',
        b1_message: '',
        b2_type: 'whatsapp',
        b2_label: 'Salah',
        b2_wa: '123',
        b2_message: '',
        b3_type: 'asing',
        b4_type: 'faq',
        b4_q0: 'Q',
        b4_a0: 'A',
        b4_q1: '',
        b4_a1: '',
      }),
    )
    // blok salah tetap tersimpan sebagai draf, indeksnya dilaporkan (indeks dalam daftar blok)
    expect(r.invalid).toEqual([2])
    expect(r.blocks.map((b) => b.type)).toEqual(['text', 'whatsapp', 'whatsapp', 'faq'])
    expect(r.blocks[2].props).toMatchObject({ wa: '', label: 'Salah' })
    expect(parseBlocks(r.blocks)).toHaveLength(3)
    expect(r.blocks[0]).toMatchObject({ id: 'id-0', hidden: true })
    expect(r.blocks[1].props).toMatchObject({ wa: '628123456789' })
    expect(r.blocks[1].id).toMatch(/[0-9a-f-]{36}/)
    expect((r.blocks[3].props as { items: unknown[] }).items).toHaveLength(1)
  })
  it('jumlah blok dibatasi dan count asing → kosong', () => {
    expect(blocksFromForm(fd({ count: 'x' })).blocks).toEqual([])
    expect(blocksFromForm(fd({ count: '9999' })).blocks).toEqual([])
    const f = new FormData()
    f.set('count', '1')
    f.set('b0_type', 'text')
    f.set('b0_body', new File(['x'], 'x.txt') as unknown as string)
    expect(blocksFromForm(f).blocks[0].props).toMatchObject({ body: '' })
  })
  it('kontak dengan nomor salah ditolak, kosong diterima', () => {
    expect(blocksFromForm(fd({ count: '1', b0_type: 'contact', b0_wa: '123' })).invalid).toEqual([
      0,
    ])
    expect(blocksFromForm(fd({ count: '1', b0_type: 'contact', b0_wa: '' })).blocks).toHaveLength(1)
  })
})

describe('parseBlocks & applyOp', () => {
  it('membuang blok rusak/asing, membatasi jumlah, menjaga hidden', () => {
    const good = newBlock('text', { heading: '', body: 'ok' })
    const raw = [
      { ...good, hidden: true },
      { id: 'x', type: 'asing', props: {} },
      { id: 'y', type: 'whatsapp', props: { label: '', wa: 'x', message: '' } },
      { type: 'text', props: { heading: '', body: '' } },
      null,
      'str',
    ]
    const out = parseBlocks(raw)
    expect(out).toHaveLength(1)
    expect(out[0].hidden).toBe(true)
    expect(parseBlocks('bukan array')).toEqual([])
    expect(parseBlocks(Array.from({ length: 50 }, () => good))).toHaveLength(MAX_BLOCKS)
  })
  it('add / up / down / delete dengan batas yang aman', () => {
    const [a, b, c] = ['text', 'quote', 'person'].map((t) => newBlock(t, BLOCKS[t].defaults))
    const base = [a, b, c]
    expect(applyOp(base, 'up:1').map((x) => x.type)).toEqual(['quote', 'text', 'person'])
    expect(applyOp(base, 'down:1').map((x) => x.type)).toEqual(['text', 'person', 'quote'])
    expect(applyOp(base, 'up:0')).toEqual(base)
    expect(applyOp(base, 'down:2')).toEqual(base)
    expect(applyOp(base, 'delete:0').map((x) => x.type)).toEqual(['quote', 'person'])
    expect(applyOp(base, 'add:faq').at(-1)?.type).toBe('faq')
    expect(applyOp(base, 'add:asing')).toEqual(base)
    expect(applyOp(base, 'delete:9')).toEqual(base)
    expect(applyOp(base, 'delete:x')).toEqual(base)
    expect(
      applyOp(
        Array.from({ length: MAX_BLOCKS }, () => a),
        'add:text',
      ),
    ).toHaveLength(MAX_BLOCKS)
    expect(base).toHaveLength(3) // tidak mengubah masukan
  })
})

describe('looseBlocks (draf)', () => {
  it('menjaga blok setengah jadi, membuang tipe asing/bentuk salah', () => {
    const half = {
      id: 'a',
      type: 'whatsapp',
      hidden: false,
      props: { label: '', wa: '', message: '' },
    }
    expect(
      looseBlocks([
        half,
        { id: 'b', type: 'asing', props: {} },
        { id: 'c', type: 'text', props: 'x' },
        { type: 'text', props: {} },
        5,
      ]),
    ).toEqual([half])
    expect(looseBlocks('x')).toEqual([])
    expect(looseBlocks(Array.from({ length: 50 }, () => half))).toHaveLength(MAX_BLOCKS)
  })
})

describe('template', () => {
  it('semua template menghasilkan blok yang dikenal; hanya yang butuh nomor WA yang belum lengkap', () => {
    for (const id of TEMPLATE_IDS) {
      const blocks = TEMPLATES[id].blocks()
      expect(blocks.length).toBeGreaterThan(0)
      expect(looseBlocks(blocks)).toHaveLength(blocks.length)
      const missing = blocks.filter((b) => b.type === 'whatsapp').length
      expect(parseBlocks(blocks)).toHaveLength(blocks.length - missing)
    }
    expect(isTemplateId('tentang')).toBe(true)
    expect(isTemplateId('lain')).toBe(false)
  })
})
