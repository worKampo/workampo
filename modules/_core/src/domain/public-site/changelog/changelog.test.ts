import { describe, expect, it } from 'vitest'
import { newestFirst, newsDate } from './changelog'

describe('@id:public-site-439-1 the entries of the changelog', () => {
  it('@id:public-site-439-1 go from the newest to the oldest, whatever order they come in', () => {
    const names = ['2027-01-15-launch', '2027-02-10-undo', '2026-12-29-a', '2027-02-10-roles']

    const sorted = newestFirst(names.map((name) => ({ name })))

    expect(sorted.map(({ name }) => name)).toEqual([
      '2027-02-10-undo',
      '2027-02-10-roles',
      '2027-01-15-launch',
      '2026-12-29-a',
    ])
  })

  it('@id:public-site-439-1 have the day their name starts with', () => {
    expect(newsDate('2027-01-15-launch')).toEqual(new Date('2027-01-15T00:00:00Z'))
  })

  it.each(['launch', '2027-1-5-launch', '2027-02-30-launch', '2027-13-01-launch', '2027-01-15'])(
    'cannot be named «%s»',
    (name) => {
      expect(() => newsDate(name)).toThrow(name)
    },
  )
})
