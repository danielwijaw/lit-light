import { ImageResponse } from 'next/og'
import { THEMES } from '@/lib/theme/presets'
import { OG_SIZE } from '@/lib/weeks/image'

export const alt = 'Lit Light: pelita kecil untuk gereja kecil'
export const size = OG_SIZE
export const contentType = 'image/png'

const t = THEMES.laut.theme

// Papan nomor lagu: kartu pratinjau tautan yang dikirim ke grup WhatsApp.
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: t.board,
        color: t.onBoard,
        padding: 72,
      }}
    >
      <div style={{ display: 'flex', fontSize: 34, color: t.accent }}>
        Lit Light · pelita kecil untuk gereja kecil
      </div>
      <div style={{ display: 'flex', fontSize: 92, lineHeight: 1.02, fontWeight: 700 }}>
        Isi sekali tiap minggu.
      </div>
      <div style={{ display: 'flex', gap: 14 }}>
        {['Situs', 'Warta', 'WhatsApp', 'Slide'].map((x) => (
          <div
            key={x}
            style={{
              display: 'flex',
              padding: '14px 26px',
              background: t.boardTile,
              color: t.onBoard,
              fontSize: 38,
              borderRadius: 10,
            }}
          >
            {x}
          </div>
        ))}
      </div>
    </div>,
    OG_SIZE,
  )
}
