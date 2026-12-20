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

  it('finds a Greek name whose final sigma depends on the letters around it', () => {
    expect(splitMatch('ΟΣ', 'ΟΣ')).toEqual({ before: '', hit: 'ΟΣ', after: '' })
    expect(splitMatch('Οδός Νότια', 'ΟΔΟΣ')).toEqual({ before: '', hit: 'Οδός', after: ' Νότια' })
    expect(splitMatch('ΟΣΟ', 'ΟΣ')).toEqual({ before: '', hit: 'ΟΣ', after: 'Ο' })
  })

  it('marks only the first match', () => {
    expect(splitMatch('Sede Sur', 'se')).toEqual({ before: '', hit: 'Se', after: 'de Sur' })
  })

  it('has nothing to mark for an empty or missing text', () => {
    expect(splitMatch('Sede Sur', '  ')).toBeNull()
    expect(splitMatch('Sede Sur', 'xyz')).toBeNull()
  })
})
