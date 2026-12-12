// Where a card goes in a column (ADR-0094): pure, over the cards in the board's order.

// Not a subtraction: Infinity - Infinity is NaN.
const compare = (a, b) => Number(a > b) - Number(a < b)
const inColumn = (cards, column) => cards.filter((card) => card.column === column)

/** The refusals of `--after <m>` for `number` going to `column`; all before any write. */
export function afterProblems({ cards, number, column, after }) {
  if (after === number) return [`#${number} cannot go after itself`]
  const card = cards.find((c) => c.number === after)
  if (!card) return [`#${after} is not on the board`]
  if (card.column !== column)
    return [`#${after} is in ${card.column || 'no column'}, not in ${column}`]
  return []
}

/**
 * The card `number` goes right after in `column` to stand where `rank` puts it: before the first
 * card of the column that ranks later (the last card when none does). Returns the issue number
 * to go after, or null for first.
 */
export function anchorByRank({ cards, number, column, rank }) {
  const others = inColumn(cards, column).filter((card) => card.number !== number)
  const later = others.findIndex((card) => rank(card.number) > rank(number))
  const before = later === -1 ? others.length : later
  return before === 0 ? null : others[before - 1].number
}

/** True when `number` already stands right after `after` (null: first) in `column`. */
export function isInPlace({ cards, number, column, after }) {
  const list = inColumn(cards, column)
  const at = list.findIndex((card) => card.number === number)
  return at !== -1 && (list[at - 1]?.number ?? null) === after
}

// The positions (in `values`) of one longest strictly increasing run: the cards that need no move.
function longestRun(values) {
  const length = values.map(() => 1)
  const from = values.map(() => -1)
  values.forEach((value, i) => {
    for (let j = 0; j < i; j++)
      if (values[j] < value && length[j] + 1 > length[i]) [length[i], from[i]] = [length[j] + 1, j]
  })
  let end = length.indexOf(Math.max(0, ...length))
  const run = new Set()
  for (; end !== -1; end = from[end]) run.add(end)
  return run
}

/**
 * The moves that put the column in the order of `rank` (ties keep the board's order), as few as
 * there can be: the cards of one longest run already in order stay, and each other card goes, in
 * the order it must end up, right after the card before it: `{ number, after }` applied in turn,
 * `after` null meaning first.
 */
export function sortMoves({ cards, column, rank }) {
  const current = inColumn(cards, column).map((card) => card.number)
  const wanted = current
    .map((number, at) => ({ number, at }))
    .sort((a, b) => compare(rank(a.number), rank(b.number)) || a.at - b.at)
    .map((card) => card.number)
  const stays = longestRun(current.map((number) => wanted.indexOf(number)))
  const fixed = new Set([...stays].map((at) => current[at]))
  return wanted.flatMap((number, at) =>
    fixed.has(number) ? [] : [{ number, after: at === 0 ? null : wanted[at - 1] }],
  )
}
