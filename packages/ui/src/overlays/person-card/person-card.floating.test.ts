import { describe, expect, it } from 'vitest'
import { placeCard } from './person-card.floating'

const avatar = (left: number, top: number) => ({ left, top, right: left + 32, bottom: top + 32 })
const at = (view: { width: number; height: number }, rtl = false) => ({
  card: { width: 288, height: 160 },
  view,
  rtl,
})
const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 375, height: 700 }

describe('where the card goes', () => {
  it('under the avatar, from its start', () => {
    expect(placeCard(avatar(200, 100), at(DESKTOP))).toEqual({
      side: 'bottom',
      left: 200,
      top: 138,
    })
    expect(placeCard(avatar(600, 100), at(DESKTOP, true)).left).toBe(632 - 288)
  })

  it('above it near the bottom of the window', () => {
    expect(placeCard(avatar(200, 740), at(DESKTOP))).toEqual({ side: 'top', left: 200, top: 574 })
  })

  it('never past the edges', () => {
    expect(placeCard(avatar(1240, 100), at(DESKTOP)).left).toBe(1280 - 288 - 8)
    expect(placeCard(avatar(0, 100), at(PHONE, true)).left).toBe(8)
    // As tall as a low window lets it be: from 8 of its top to 8 of its bottom.
    const low = { card: { width: 288, height: 184 }, view: { width: 700, height: 200 }, rtl: false }
    expect(placeCard(avatar(200, 90), low).top).toBe(8)
  })
})
