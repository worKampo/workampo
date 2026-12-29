import { describe, expect, it } from 'vitest'
import { hasEveryWord } from './help-search'

// What the engine gives: the text of the guide and the positions of the words it says it found.
const found = (content: string, ...words: string[]) => ({
  content,
  locations: words.map((word) => content.split(' ').indexOf(word)),
})
const es = (typed: string) => ({ typed, lang: 'es' })
const ca = (typed: string) => ({ typed, lang: 'ca' })
const TEXT = 'Mueve el «Almacén» de la empresa a otra unidad.'

describe('hasEveryWord', () => {
  it.each([
    { lang: 'es', typed: 'unidad', word: 'unidad.' },
    { lang: 'es', typed: 'UNI', word: 'unidad.' },
    { lang: 'es', typed: 'almacen', word: '«Almacén»' },
    { lang: 'es', typed: 'Almacén', word: '«Almacén»' },
    { lang: 'es', typed: 'almacenes', word: '«Almacén»' },
    { lang: 'es', typed: 'estructuras', word: 'estructura,' },
    { lang: 'es', typed: 'luces', word: 'luz' },
    { lang: 'en', typed: 'company', word: 'companies' },
    { lang: 'en', typed: 'companies', word: 'company' },
    { lang: 'ca', typed: 'unitats', word: 'unitat' },
    { lang: 'ca', typed: 'estructures', word: 'estructura' },
    { lang: 'ca', typed: 'botigues', word: 'botiga' },
    { lang: 'ca', typed: 'accessos', word: 'accés' },
  ])('@id:public-site-753-1 in $lang, «$typed» is in a guide with «$word»', (example) => {
    expect(hasEveryWord(example, found(example.word, example.word))).toBe(true)
  })

  it.each([
    ['elefante', 'el'],
    ['azul', 'a'],
    ['desierto', 'de'],
    ['des', 'de'],
    ['perro', 'pero'],
    ['pared', 'para'],
    ['pera', 'pero'],
    ['cama', 'cambia'],
    ['verano', 'ver'],
    ['nadar', 'nada'],
    ['pulso', 'pulsa'],
  ])('@id:public-site-753-3 «%s» is not in a guide only for its «%s»', (typed, word) => {
    expect(hasEveryWord(es(typed), found(word, word))).toBe(false)
  })

  it.each([
    ['loss', 'loses'],
    ['loses', 'loss'],
  ])('@id:public-site-753-3 the English «%s» is not a form of «%s»', (typed, word) => {
    expect(hasEveryWord({ typed, lang: 'en' }, found(word, word))).toBe(false)
  })

  it('@id:public-site-753-3 with several words, each one has to be there', () => {
    expect(hasEveryWord(es('almacen unidad'), found(TEXT, '«Almacén»', 'unidad.'))).toBe(true)
    expect(hasEveryWord(es('almacen elefante'), found(TEXT, '«Almacén»', 'el'))).toBe(false)
  })

  it.each([
    ['unidad', 'unitat'],
    ['acceso', 'accés'],
    ['accesos', 'accés'],
    ['accesos', 'accessos'],
    ['nombre', 'nom'],
    ['personas', 'persona'],
    ['equipos', 'equip'],
  ])('@id:public-site-753-4 the Spanish «%s» is not the Catalan «%s»', (typed, word) => {
    expect(hasEveryWord(ca(typed), found(word, word))).toBe(false)
  })

  it('reads a word with an apostrophe by its parts', () => {
    const guide = found('Obre l’estructura', 'l’estructura')

    expect(hasEveryWord(ca('estructura'), guide)).toBe(true)
    expect(hasEveryWord(ca('l’estructura'), guide)).toBe(true)
    expect(hasEveryWord(ca("l'estructura"), guide)).toBe(true)
  })

  it('finds nothing with only signs, nor at a position the text does not have', () => {
    expect(hasEveryWord(es('«»'), found(TEXT, 'el'))).toBe(false)
    expect(hasEveryWord(es('unidad'), { content: 'unidad', locations: [9] })).toBe(false)
  })
})
