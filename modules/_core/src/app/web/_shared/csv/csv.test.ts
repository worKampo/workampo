import { describe, expect, it } from 'vitest'
import { csvOf } from './csv'

const linesOf = (rows: string[][]) => csvOf(rows).replace('\uFEFF', '').split('\r\n')

describe('the text of a CSV', () => {
  it('starts with its mark and has a line per row', () => {
    expect(csvOf([['Email', 'Rol']])).toBe('\uFEFFEmail;Rol\r\n')
    expect(
      linesOf([
        ['a', 'b'],
        ['c', 'd'],
      ]),
    ).toEqual(['a;b', 'c;d', ''])
  })

  it('quotes a cell with a separator, a quote or a line break', () => {
    expect(linesOf([['Norte; Sur', 'La "Nave"', 'a,b']])[0]).toBe(
      '"Norte; Sur";"La ""Nave""";"a,b"',
    )
    expect(csvOf([['a\nb']])).toContain('"a\nb"')
  })

  it.each(['=1+1', '+34', '-5', '@SUM(A1)', '\tx'])(
    'leaves %j as text, not as a formula',
    (cell) => {
      expect(linesOf([[cell]])[0]).toBe(`'${cell}`)
    },
  )

  it('leaves as text what a spreadsheet that splits by commas would run', () => {
    expect(linesOf([['Norte,=1+1,Sur']])[0]).toBe('"Norte,\'=1+1,Sur"')
  })
})
