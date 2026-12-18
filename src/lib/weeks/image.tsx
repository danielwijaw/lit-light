import { ImageResponse } from 'next/og'
import { DEFAULT_THEME, THEMES, type ThemeId } from '@/lib/theme/presets'
import type { StoryPage, StorySection } from './story'

const t = THEMES[DEFAULT_THEME].theme

export const STORY_SIZE = { width: 1080, height: 1920 }
export const OG_SIZE = { width: 1200, height: 630 }

const TGL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

type Palette = (typeof THEMES)[ThemeId]['theme']

function Card({ s, c }: { s: StorySection; c: Palette }) {
  const dark = s.tone === 'dark'
  const muted = dark ? c.boardMuted : c.muted
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        padding: '44px 48px',
        borderRadius: 44,
        background: dark ? c.board : c.surface,
        color: dark ? c.onBoard : c.text,
      }}
    >
      <div style={{ display: 'flex', fontSize: 52, fontWeight: 600 }}>{s.title}</div>
      {s.rows.map((r, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: s.layout === 'split' ? 'space-between' : 'flex-start',
            gap: 24,
            fontSize: 32,
            lineHeight: 1.35,
          }}
        >
          {s.layout === 'table' ? (
            <>
              <div style={{ display: 'flex', width: 300, color: muted, flexShrink: 0 }}>{r.a}</div>
              <div style={{ display: 'flex', fontWeight: 600, flexGrow: 1 }}>{r.b}</div>
            </>
          ) : s.layout === 'split' ? (
            <>
              <div style={{ display: 'flex' }}>{r.a}</div>
              <div style={{ display: 'flex', fontWeight: 600 }}>{r.b}</div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', fontWeight: 700 }}>{r.a}</div>
              {r.b && <div style={{ display: 'flex', fontSize: 30, color: muted }}>{r.b}</div>}
            </div>
          )}
        </div>
      ))}
      {s.note && <div style={{ display: 'flex', fontSize: 26, color: muted }}>{s.note}</div>}
    </div>
  )
}

/** Satu halaman warta sebagai gambar story 9:16 (kanvas Warta; warna tema gereja; hanya flexbox, syarat Satori). */
export function storyImage(
  page: StoryPage,
  index: number,
  count: number,
  meta: { churchName: string; startsOn: string; theme: ThemeId },
) {
  const c = THEMES[meta.theme].theme
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 44,
        padding: '88px 80px',
        background: c.card,
        color: c.text,
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          right: -180,
          top: -180,
          width: 600,
          height: 600,
          borderRadius: 300,
          background: c.accent,
          opacity: 0.12,
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <svg width="88" height="88" viewBox="0 0 128 128">
            <rect width="128" height="128" rx="30" fill={c.surface} />
            <path
              d="M80 18c7 11 15 18 12 30-2 8-8 12-12 12s-10-4-12-12c-3-12 5-19 12-30z"
              fill={c.accent}
            />
            <path
              d="M22 70c6 22 22 32 42 32s30-8 36-20l10-14H70c-4 0-6 2-6 2H22z"
              fill={c.primary}
            />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 36, fontStyle: 'italic' }}>Warta</div>
            <div style={{ display: 'flex', fontSize: 36, fontWeight: 800 }}>{meta.churchName}</div>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            fontSize: 30,
            fontWeight: 600,
          }}
        >
          <div style={{ display: 'flex' }}>Minggu,</div>
          <div style={{ display: 'flex' }}>
            {TGL.format(new Date(`${meta.startsOn}T00:00:00Z`).getTime() + 6 * 86_400_000)}
          </div>
        </div>
      </div>
      {page.sections.map((s) => (
        <Card key={s.title} s={s} c={c} />
      ))}
      <div
        style={{
          display: 'flex',
          marginTop: 'auto',
          fontSize: 28,
          color: c.muted,
        }}
      >
        Halaman {index + 1} dari {count}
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
