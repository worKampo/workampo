import { type SQL, type SQLWrapper, sql } from 'drizzle-orm'

// The accented letters of the names of western Europe and of Romania, and Ł, Č, Š, Ž and Ø, composed (NFC), by the
// letter they fold to. Both cases, since SQLite's lower() only knows ASCII. Not every letter: D1 nests at most 100
// expressions and each letter here is one. With these 70 a search with every filter has room for 6 more.
const LETTERS: Record<string, string> = {
  a: 'áàâäãåăÁÀÂÄÃÅĂ',
  c: 'çčÇČ',
  e: 'éèêëÉÈÊË',
  i: 'íìîïÍÌÎÏ',
  l: 'łŁ',
  n: 'ñÑ',
  o: 'óòôöõøÓÒÔÖÕØ',
  s: 'šșŠȘ',
  t: 'țȚ',
  u: 'úùûüÚÙÛÜ',
  y: 'ýÿÝŸ',
  z: 'žŽ',
}

const PAIRS = Object.entries(LETTERS).flatMap(([plain, accented]) =>
  Array.from(accented, (letter) => [letter, plain] as const),
)

// A text as the lists search and sort it, ignoring case and accents: the column's side and the typed text's side fold
// the same letters. One that is not in the table only matches itself, in the same case.
export const foldedColumn = (column: SQLWrapper): SQL =>
  PAIRS.reduce<SQL>(
    // Raw: they are constants of this file, and D1 binds at most 100 values.
    (folded, [letter, plain]) => sql`replace(${folded}, ${sql.raw(`'${letter}', '${plain}'`)})`,
    sql`lower(${column})`,
  )

export const foldedText = (text: string): string =>
  PAIRS.reduce(
    (folded, [letter, plain]) => folded.replaceAll(letter, plain),
    text.normalize('NFC'),
  ).replace(/[A-Z]/g, (letter) => letter.toLowerCase())
