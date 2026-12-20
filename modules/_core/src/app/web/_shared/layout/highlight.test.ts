import { describe, expect, it } from 'vitest'
import { splitMatch } from './highlight'

describe('splitMatch', () => {
  it('finds the text ignoring case and accents, and keeps the name as written', () => {
    expect(splitMatch('Almacén Norte', 'alma')).toEqual({
      before: '',
      hit: 'Alma',
      after: 'cén Norte',
    })
    expect(splitMatch('Almacén Norte', 'CEN')).toEqual({
      before: 'Alma',
      hit: 'cén',
      after: ' Norte',
    })
  })

  it('marks only the first match', () => {
    expect(splitMatch('Sede Sur', 'se')).toEqual({ before: '', hit: 'Se', after: 'de Sur' })
  })

  it('has nothing to mark for an empty or missing text', () => {
    expect(splitMatch('Sede Sur', '  ')).toBeNull()
    expect(splitMatch('Sede Sur', 'xyz')).toBeNull()
  })
})
