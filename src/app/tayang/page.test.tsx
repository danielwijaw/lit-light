import { Suspense } from 'react'
import { describe, expect, it } from 'vitest'
import TayangPage, { metadata } from './page'

describe('/tayang', () => {
  it('dibungkus Suspense dan punya judul', () => {
    expect(TayangPage().type).toBe(Suspense)
    expect(metadata.title).toContain('Tayang')
  })
})
