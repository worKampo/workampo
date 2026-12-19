export type TreeRow<Row> = {
  row: Row
  id: string
  depth: number
  match: boolean
  anc: boolean
  kids: number
  open: boolean
}

type TreeOptions<Row> = {
  id: (row: Row) => string
  parent: (row: Row) => string | null
  // The ids that match the search and the filters; none when nothing narrows the list.
  matches?: ReadonlySet<string> | null
  // Whether the person left the branch open (every branch is open by default).
  open: (id: string) => boolean
}

// The rows in hierarchy order. A search or filters narrow it to the matches plus their ancestors (dimmed, never counted).
export function treeRows<Row>(rows: Row[], options: TreeOptions<Row>): TreeRow<Row>[] {
  const { id, parent, matches = null, open } = options
  const byId = new Map(rows.map((row) => [id(row), row]))
  const shown = new Set(byId.keys())
  const ancestors = new Set<string>()

  if (matches) {
    shown.clear()
    for (const match of matches) {
      if (!byId.has(match)) continue
      shown.add(match)
      let up = parent(byId.get(match) as Row)
      // The seen set stops a parent loop.
      while (up !== null && byId.has(up) && !shown.has(up) && !ancestors.has(up)) {
        ancestors.add(up)
        up = parent(byId.get(up) as Row)
      }
    }
    for (const ancestor of ancestors) shown.add(ancestor)
  }

  const children = new Map<string | null, Row[]>()
  for (const row of rows) {
    if (!shown.has(id(row))) continue
    const up = parent(row)
    const key = up !== null && byId.has(up) ? up : null
    const group = children.get(key)
    if (group) group.push(row)
    else children.set(key, [row])
  }

  const result: TreeRow<Row>[] = []
  const visit = (row: Row, depth: number) => {
    const rowId = id(row)
    const kids = children.get(rowId) ?? []
    const isMatch = matches ? matches.has(rowId) : false
    const isOpen = matches ? true : open(rowId)
    result.push({
      row,
      id: rowId,
      depth,
      match: isMatch,
      anc: matches ? !isMatch : false,
      kids: kids.length,
      open: isOpen,
    })
    if (isOpen) for (const kid of kids) visit(kid, depth + 1)
  }
  for (const root of children.get(null) ?? []) visit(root, 0)
  return result
}
