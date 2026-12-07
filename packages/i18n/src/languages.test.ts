import { describe, expect, it } from 'vitest'
import { LANGUAGES } from './index'

// Ticket 304: the interface language is a segmented control (`EN · ES · CA`) in the sign-in bar and in the
// user menu while there are up to 5 languages; with more it is a `Select`, in both places at once.
describe('the languages of the interface', () => {
  it('are at most 5: with more, the language control becomes a Select here and in the user menu at once (docs/design/patterns.md)', () => {
    expect(
      LANGUAGES.length,
      'LANGUAGES has more than 5 entries: the sign-in segmented control and the user menu group must become a Select at once, and docs/design/patterns.md «Language selector» must say so',
    ).toBeLessThanOrEqual(5)
  })
})
