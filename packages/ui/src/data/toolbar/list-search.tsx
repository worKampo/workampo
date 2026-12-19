import { useEffect, useRef, useState } from 'react'
import type { ListConfig } from '../config/list-config'
import { DataIcons } from '../data-icons'
import type { DataListLabels, ListState } from '../data-list.types'
import { withSearch } from '../state/list-state'

export type ListSearchProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
}

// docs/design/patterns.md, Lists, Toolbar: the table's search, max 320 px, on the white surface (`--surface`) while the
// other fields keep their fill. Every keystroke is the next state, from page 1; the browser's own × and Esc clear it.
export function ListSearch<Row>({ config, state, onStateChange }: ListSearchProps<Row>) {
  const [text, setText] = useState(state.q)
  const input = useRef<HTMLInputElement>(null)

  // A search changed from elsewhere («Borrar búsqueda», «Restablecer tabla», the URL) shows; the person's typing wins.
  useEffect(() => {
    if (document.activeElement !== input.current) setText(state.q)
  }, [state.q])

  if (!config.search) return null

  return (
    <div className="relative flex min-w-40 max-w-80 grow items-center">
      <span className="pointer-events-none absolute start-2.5 text-text-3">{DataIcons.search}</span>
      <input
        ref={input}
        type="search"
        aria-label={config.search.label}
        placeholder={config.search.placeholder}
        value={text}
        autoComplete="off"
        onChange={(event) => {
          setText(event.target.value)
          onStateChange(withSearch(state, event.target.value))
        }}
        className="h-9 w-full rounded-lg border border-field-line bg-surface ps-8 pe-2 text-body text-text placeholder:text-text-3 hover:border-field-hover-border focus:border-ui focus:shadow-(--shadow-field-focus) focus:outline-hidden pointer-coarse:h-11 pointer-coarse:text-base"
      />
    </div>
  )
}
