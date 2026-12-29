import { describe, expect, it } from 'vitest'
import { guidesAround, HELP_GUIDES, HELP_TOPICS, nearestGuide } from './help-guides'

const GUIDES = [{ key: 'invitation' }, { key: 'team' }, { key: 'team/member' }, { key: 'history' }]

describe('nearestGuide', () => {
  it.each([
    ['team', 'team'],
    ['team/', 'team'],
    ['team/invitation', 'team'],
    ['team/member', 'team/member'],
    ['team/member/access', 'team/member'],
    // Starts as a guide's key, and is not under it.
    ['teams', null],
    ['roles', null],
    ['', null],
    ['../team', null],
    ['https://evil.example/team', null],
  ])('@id:public-site-673-2 «%s» goes up to %s', (key, guide) => {
    expect(nearestGuide(key, GUIDES)).toBe(guide)
  })
})

describe('guidesAround', () => {
  it('gives the guides before and after, and none past the ends', () => {
    expect(guidesAround('team', GUIDES)).toEqual({ previous: 'invitation', next: 'team/member' })
    expect(guidesAround('invitation', GUIDES)).toEqual({ previous: null, next: 'team' })
    expect(guidesAround('history', GUIDES)).toEqual({ previous: 'team/member', next: null })
  })
})

it('the published guides are listed topic by topic, so «next» follows the index', () => {
  const topics = HELP_GUIDES.map((guide) => HELP_TOPICS.indexOf(guide.topic))

  expect(topics).toEqual([...topics].sort((one, other) => one - other))
  expect(new Set(HELP_GUIDES.map((guide) => guide.key)).size).toBe(HELP_GUIDES.length)
})
