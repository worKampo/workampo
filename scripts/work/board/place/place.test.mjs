// Ticket 302: where a card goes in a column.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rankOf } from '../../order/ticket-order/ticket-order.mjs'
import { afterProblems, anchorByRank, isInPlace, sortMoves } from './place.mjs'

const rank = rankOf([1, 2, 3, 4, 5])
const cards = [
  { id: 'b', number: 2, column: 'Ready' },
  { id: 'a', number: 4, column: 'Ready' },
  { id: 'c', number: 9, column: 'Ready' },
  { id: 'd', number: 1, column: 'Build' },
  { id: 'e', number: 8, column: 'Ready' },
]

test('afterProblems: itself, a card off the board and a card of another column are refused', () => {
  const base = { cards, number: 3, column: 'Ready' }
  assert.deepEqual(afterProblems({ ...base, after: 2 }), [])
  assert.match(afterProblems({ ...base, after: 3 })[0], /#3 cannot go after itself/)
  assert.match(afterProblems({ ...base, after: 77 })[0], /#77 is not on the board/)
  assert.match(afterProblems({ ...base, after: 1 })[0], /#1 is in Build, not in Ready/)
})

test('anchorByRank: stands before the first card of the column that ranks later', () => {
  const base = { cards, column: 'Ready', rank }
  assert.equal(anchorByRank({ ...base, number: 1 }), null) // before 4
  assert.equal(anchorByRank({ ...base, number: 3 }), 2) // after 2, before 4
  assert.equal(anchorByRank({ ...base, number: 5 }), 4) // before 9, which is outside the order
})

test('anchorByRank: a card outside the order goes after the last card; an empty column has none', () => {
  assert.equal(anchorByRank({ cards, column: 'Ready', rank, number: 77 }), 8)
  assert.equal(anchorByRank({ cards: [], column: 'Ready', rank, number: 3 }), null)
})

test('anchorByRank: the card itself is left out of the column it is already in', () => {
  assert.equal(anchorByRank({ cards, column: 'Ready', rank, number: 2 }), null)
})

test('isInPlace: right after the anchor, or first', () => {
  const base = { cards, column: 'Ready' }
  assert.equal(isInPlace({ ...base, number: 4, after: 2 }), true)
  assert.equal(isInPlace({ ...base, number: 4, after: null }), false)
  assert.equal(isInPlace({ ...base, number: 2, after: null }), true)
  assert.equal(isInPlace({ ...base, number: 1, after: null }), false) // another column
})

test('sortMoves: one card out of place is one move, wherever it stands', () => {
  const column = (list) => list.map((number) => ({ id: `i${number}`, number, column: 'Ready' }))
  const big = Array.from({ length: 20 }, (_, i) => i + 1)
  const firstGoesLast = [...big.slice(1), 1]
  const moves = sortMoves({ cards: column(firstGoesLast), column: 'Ready', rank: (n) => n })
  assert.deepEqual(moves, [{ number: 1, after: null }])
  const unsorted = column([4, 2, 9, 8])
  assert.equal(sortMoves({ cards: unsorted, column: 'Ready', rank }).length, 1)
})

test('sortMoves: an ordered column needs no move', () => {
  const sorted = [1, 2, 3].map((number) => ({ id: `i${number}`, number, column: 'Ready' }))
  assert.deepEqual(sortMoves({ cards: sorted, column: 'Ready', rank }), [])
})

test('sortMoves: applying the moves one after the other gives the order', () => {
  const shuffled = [5, 3, 9, 1, 8, 2].map((number) => ({
    id: `i${number}`,
    number,
    column: 'Ready',
  }))
  const list = shuffled.map((c) => c.number)
  for (const { number, after } of sortMoves({ cards: shuffled, column: 'Ready', rank })) {
    list.splice(list.indexOf(number), 1)
    list.splice(after === null ? 0 : list.indexOf(after) + 1, 0, number)
  }
  assert.deepEqual(list, [1, 2, 3, 5, 9, 8])
})

test('sortMoves: any shuffle ends in the order when its moves are applied in turn', () => {
  let seed = 7
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  for (let round = 0; round < 50; round++) {
    const numbers = Array.from({ length: 12 }, (_, i) => i + 1).sort(() => random() - 0.5)
    const column = numbers.map((number) => ({ id: `i${number}`, number, column: 'Ready' }))
    const list = [...numbers]
    for (const { number, after } of sortMoves({ cards: column, column: 'Ready', rank: (n) => n })) {
      list.splice(list.indexOf(number), 1)
      list.splice(after === null ? 0 : list.indexOf(after) + 1, 0, number)
    }
    assert.deepEqual(
      list,
      [...numbers].sort((a, b) => a - b),
    )
  }
})
