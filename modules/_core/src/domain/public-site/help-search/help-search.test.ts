import { describe, expect, it } from 'vitest'
import { hasEveryWord } from './help-search'

// What the engine gives: the text of the guide and the positions of the words it says it found.
const found = (content: string, ...words: string[]) => ({
  content,
  locations: words.map((word) => content.split(' ').indexOf(word)),
})
const TEXT = 'Mueve el «Almacén» de la empresa a otra unidad. Una estructura, dos companies company'

describe('hasEveryWord', () => {
  it.each([
    ['unidad', 'unidad.'],
    ['UNI', 'unidad.'],
    ['almacen', '«Almacén»'],
    ['Almacén', '«Almacén»'],
    ['almacenes', '«Almacén»'],
    ['estructuras', 'estructura,'],
    ['company', 'companies'],
    ['companies', 'company'],
  ])('@id:public-site-753-1 «%s» is in a guide with «%s»', (typed, word) => {
    expect(hasEveryWord(typed, found(TEXT, word))).toBe(true)
  })

  it.each([
    ['elefante', 'el'],
    ['azul', 'a'],
    ['desierto', 'de'],
    ['lazo', 'la'],
  ])('@id:public-site-753-3 «%s» is not in a guide only for its «%s»', (typed, word) => {
    expect(hasEveryWord(typed, found(TEXT, word))).toBe(false)
  })

  it('@id:public-site-753-3 with several words, each one has to be there', () => {
    expect(hasEveryWord('almacen unidad', found(TEXT, '«Almacén»', 'unidad.'))).toBe(true)
    expect(hasEveryWord('almacen elefante', found(TEXT, '«Almacén»', 'el'))).toBe(false)
  })

  it('@id:public-site-753-4 a word of another language is not found for starting alike', () => {
    expect(hasEveryWord('unidad', found('Obre la unitat', 'unitat'))).toBe(false)
    expect(hasEveryWord('almacén', found('Al menú', 'Al'))).toBe(false)
  })

  it('reads a word with an apostrophe by its parts', () => {
    const guide = found('Obre l’estructura', 'l’estructura')

    expect(hasEveryWord('estructura', guide)).toBe(true)
    expect(hasEveryWord('l’estructura', guide)).toBe(true)
    expect(hasEveryWord("l'estructura", guide)).toBe(true)
  })

  it('finds nothing with only signs, nor at a position the text does not have', () => {
    expect(hasEveryWord('«»', found(TEXT, 'el'))).toBe(false)
    expect(hasEveryWord('unidad', { content: 'unidad', locations: [9] })).toBe(false)
  })
})
