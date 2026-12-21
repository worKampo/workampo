import { describe, expect, it } from 'vitest'
import { personText } from './person-text'

// Note 573: the same name with its accent typed in two ways is one name.
describe('personText', () => {
  it('trims and composes a letter with its combining accent into one character', () => {
    const decomposed = '  Almace\u0301n Norte '

    expect(personText(decomposed)).toBe('Almacén Norte')
    expect(personText(decomposed)).toBe(personText('Almacén Norte'))
  })

  it('leaves what is already composed, other scripts and inner spaces as they are', () => {
    expect(personText('Ñandú  北京 مرحبا')).toBe('Ñandú  北京 مرحبا')
  })
})
