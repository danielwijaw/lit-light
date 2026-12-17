import { ImageResponse } from 'next/og'
import { DEFAULT_THEME, THEMES } from '@/lib/theme/presets'
import type { Slide } from './slides'

const t = THEMES[DEFAULT_THEME].theme

export const STORY_SIZE = { width: 1080, height: 1920 }
export const OG_SIZE = { width: 1200, height: 630 }

/** Satu slide warta sebagai gambar story 9:16 (warna tema gereja; hanya flexbox, syarat Satori). */
export function storyImage(slide: Slide, index: number, count: number) {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        background: t.board,
        color: t.onBoard,
        padding: 96,
      }}
    >
      <div style={{ display: 'flex', fontSize: 44, color: t.accent }}>{slide.kicker}</div>
      <div
        style={{
          display: 'flex',
          fontSize: slide.title.length > 60 ? 64 : 88,
          marginTop: 24,
          lineHeight: 1.15,
        }}
      >
        {slide.title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 56, gap: 20 }}>
        {slide.lines.map((l) => (
          <div key={l} style={{ display: 'flex', fontSize: 46, lineHeight: 1.3 }}>
            {l}
          </div>
        ))}
      </div>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          bottom: 80,
          right: 96,
          fontSize: 36,
          color: t.accent,
        }}
      >
        {index + 1} / {count}
      </div>
    </div>,
    {
      ...STORY_SIZE,
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline; filename="warta.png"',
      },
    },
  )
}

/** Kartu pratinjau tautan (OG 1200×630). */
export function ogCard(title: string, subtitle: string, note = '') {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        background: t.board,
        color: t.onBoard,
        padding: 72,
      }}
    >
      <div style={{ display: 'flex', fontSize: 36, color: t.accent }}>{subtitle}</div>
      <div style={{ display: 'flex', fontSize: 84, marginTop: 16, lineHeight: 1.1 }}>{title}</div>
      {note && <div style={{ display: 'flex', fontSize: 40, marginTop: 28 }}>{note}</div>}
    </div>,
    OG_SIZE,
  )
}
