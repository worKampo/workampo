// The unit picker's tree, worked out from the options as they arrive: in tree order (pre-order), each with its depth.

export type Unit = {
  id: string
  name: string
  depth: number
  path?: string | undefined
  avatarName?: string | undefined
}

export type TreeRow<T extends Unit> = {
  option: T
  // The ids of the units above it, from the root down.
  above: string[]
  hasUnits: boolean
}

// What the person folded (false) or unfolded (true) by hand, by id; the rest follows the opening state.
export type Folds = Record<string, boolean>

export function treeRows<T extends Unit>(options: T[]): TreeRow<T>[] {
  const stack: T[] = []
  return options.map((option, index) => {
    while ((stack.at(-1)?.depth ?? -1) >= option.depth) stack.pop()
    const above = stack.map((unit) => unit.id)
    stack.push(option)
    const next = options[index + 1]
    return { option, above, hasUnits: !!next && next.depth > option.depth }
  })
}

// The root never folds; a unit unfolds when the person said so, else when the chosen unit is under it.
export const unfolding =
  (folds: Folds, chosenAbove: string[]) =>
  <T extends Unit>({ option }: TreeRow<T>) =>
    option.depth === 0 ||
    (Object.hasOwn(folds, option.id) ? folds[option.id] === true : chosenAbove.includes(option.id))

// Case and accents do not matter: «almacen» finds «Almacén», «nandu» finds «Ñandú».
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

export const searchText = (query: string) => plain(query.trim())

// With a search the list is flat: every match, whatever is folded. Without one, the rows whose units above are all
// unfolded.
export function shownRows<T extends Unit>({
  rows,
  needle,
  folds,
  chosenId,
}: {
  rows: TreeRow<T>[]
  needle: string
  folds: Folds
  chosenId: string | undefined
}) {
  if (needle)
    return rows.filter(({ option }) =>
      [option.name, option.path ?? ''].some((text) => plain(text).includes(needle)),
    )

  const isUnfolded = unfolding(folds, chosenAboveOf(rows, chosenId))
  const byId = new Map(rows.map((row) => [row.option.id, row]))
  const unfolded = (id: string) => {
    const row = byId.get(id)
    return !row || isUnfolded(row)
  }
  return rows.filter((row) => row.above.every(unfolded))
}

export const chosenAboveOf = <T extends Unit>(rows: TreeRow<T>[], chosenId: string | undefined) =>
  rows.find((row) => row.option.id === chosenId)?.above ?? []
