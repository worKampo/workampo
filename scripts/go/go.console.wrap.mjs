// Breaks the long lines of the console between words: each one goes on below its own text.
import { stripVTControlCharacters } from 'node:util'

// What goes before the text of a line: its time, its mark, its dash, its box and its number.
const HEAD = /^ *(?:\d{2}:\d{2} )?(?:[✓◆✗■!▶▷·] )?(?:[-*] )?(?:\[[ ✓]\] )?(?:\d+\. )?/

// The codes of the colours take no room.
const widthOf = (text) => [...stripVTControlCharacters(text)].length

function wrapLine(line, width) {
  if (widthOf(line) <= width) return line
  const hang = stripVTControlCharacters(line).match(HEAD)[0].length
  const rows = []
  let row = ''
  for (const [piece, word] of line.matchAll(/ *([^ ]+)/g)) {
    // With only its head in the row, a word that does not fit would not fit below either.
    if (widthOf(row) > hang && widthOf(row + piece) > width) {
      rows.push(row)
      row = ' '.repeat(hang) + word
    } else row += piece
  }
  return [...rows, row].join('\n')
}

/** A word longer than `width`, as an address, stays whole. */
export const wrap = (text, width) =>
  text
    .split('\n')
    .map((line) => wrapLine(line, width))
    .join('\n')
