import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, 'globals.css'), 'utf8')

/** Isi blok `@media (prefers-reduced-motion: …) { … }` (kurung seimbang). */
function motionBlocks(src: string): string[] {
  const out: string[] = []
  for (const m of src.matchAll(/@media \(prefers-reduced-motion: [a-z-]+\) \{/g)) {
    const start = m.index + m[0].length
    let depth = 1
    let i = start
    while (depth > 0) depth += src[i++] === '{' ? 1 : src[i - 1] === '}' ? -1 : 0
    out.push(src.slice(start, i - 1))
  }
  return out
}

function outsideMotion(src: string): string {
  let rest = src
  for (const b of motionBlocks(src)) rest = rest.replace(b, '')
  return rest
}

describe('gerak (D-63)', () => {
  it('semua transition/animation berada di dalam blok prefers-reduced-motion', () => {
    const rest = outsideMotion(css).replace(/\/\*[\s\S]*?\*\//g, '')
    const keyframesFree = rest.replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    expect(keyframesFree).not.toMatch(/\b(transition|animation)(-[a-z]+)?\s*:/)
    expect(motionBlocks(css).length).toBeGreaterThanOrEqual(2)
  })

  it('@keyframes hanya menganimasikan transform dan opacity', () => {
    const frames = [...css.matchAll(/@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)]
    expect(frames.map((f) => f[1])).toEqual(
      expect.arrayContaining(['ll-rise', 'll-pop', 'll-fade', 'board-flip']),
    )
    for (const [, , body] of frames) {
      const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map((p) => p[1])
      expect(props.every((p) => p === 'transform' || p === 'opacity')).toBe(true)
    }
  })

  it('token durasi ≤400 ms, jeda stagger ≤300 ms, hanya 6 anak pertama', () => {
    const durs = [...css.matchAll(/--ll-dur-[a-z]+:\s*(\d+)ms/g)].map((m) => Number(m[1]))
    expect(durs.length).toBe(4)
    expect(Math.max(...durs)).toBeLessThanOrEqual(400)
    const delays = [...css.matchAll(/animation-delay:\s*(\d+)ms/g)].map((m) => Number(m[1]))
    expect(delays).toHaveLength(5)
    expect(Math.max(...delays)).toBeLessThanOrEqual(300)
    expect(css).toContain('.stagger > :nth-child(-n + 6)')
  })

  it('kelas tekan memakai scale 0.97 (ikon 0.96) dan easing token', () => {
    expect(css).toMatch(/\.press:active\s*\{\s*transform: scale\(0\.97\)/)
    expect(css).toMatch(/\.press-sm:active\s*\{\s*transform: scale\(0\.96\)/)
    expect(css).toContain('--ll-ease-out: cubic-bezier(0.22, 1, 0.36, 1)')
    expect(css).toContain('.pop {')
    expect(css).toContain('var(--pop-origin')
  })

  it('reduced-motion hanya fade ≤100 ms', () => {
    const reduce = motionBlocks(css).find((b) => b.includes('ll-fade'))
    expect(reduce).toMatch(/animation: ll-fade 100ms/)
    expect(reduce).not.toMatch(/transform/)
  })
})
