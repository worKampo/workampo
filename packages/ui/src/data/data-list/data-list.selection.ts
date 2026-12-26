import { useState } from 'react'
import type { ListState } from './data-list.types'

// What asks the server again: a change of any of these puts every row back and clears the selection.
const queryKeyOf = ({ view, q, sort, page, pageSize, f }: ListState) =>
  JSON.stringify([view, q, sort, page, pageSize, f])

// The rows chosen in a list. A new query drops them for good, also what an action still on its way would leave; hiding a
// column does not. `turn` counts the queries, so two visits to the same one are told apart.
export function useSelection(state: ListState, start: string[] = []) {
  const key = queryKeyOf(state)
  const [chosen, setChosen] = useState({ key, turn: 0, ids: start })
  if (chosen.key !== key) setChosen({ key, turn: chosen.turn + 1, ids: [] })

  return {
    selected: chosen.key === key ? chosen.ids : [],
    turn: chosen.turn,
    select: (ids: string[]) =>
      setChosen((current) => (current.turn === chosen.turn ? { ...current, ids } : current)),
  }
}
