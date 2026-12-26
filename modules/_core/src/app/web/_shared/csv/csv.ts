// A spreadsheet opens the file in the columns it has: the mark says it is UTF-8 and the semicolon is what one in Spanish or
// Catalan separates with, where the comma is the decimal one.
const MARK = '\uFEFF'
const SEPARATOR = ';'

// A cell that starts like a formula would run as one when the file opens: the quote makes it text. Also after a comma, where
// a spreadsheet in English splits the cell.
const asText = (cell: string) => cell.replace(/(^|,)([=+\-@\t\r])/g, "$1'$2")
const quoted = (cell: string) => (/[";,\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)

export const csvOf = (rows: readonly (readonly string[])[]): string =>
  MARK +
  rows.map((row) => `${row.map((cell) => quoted(asText(cell))).join(SEPARATOR)}\r\n`).join('')

export function downloadCsv(name: string, rows: readonly (readonly string[])[]) {
  const url = URL.createObjectURL(new Blob([csvOf(rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
