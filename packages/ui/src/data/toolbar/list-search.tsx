import { useEffect, useRef, useState } from 'react'
import { Tooltip } from '../../overlays/overlays'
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
// other fields keep their fill. Every keystroke is the next state, from page 1, as in the prototype. Esc and its own ×
// clear it in every browser (Firefox draws no ×; the browser's own is hidden). The × is for the pointer, like the
// browser's: out of the tab order and of the accessibility tree, the keyboard has Esc, so the page's one button named
// «Borrar búsqueda» stays the no-results one.
export function ListSearch<Row>({ config, state, onStateChange, labels }: ListSearchProps<Row>) {
  const [text, setText] = useState(state.q)
  const input = useRef<HTMLInputElement>(null)

  // A search changed from elsewhere («Borrar búsqueda», «Restablecer tabla», the URL) shows; the person's typing wins.
  useEffect(() => {
    if (document.activeElement !== input.current) setText(state.q)
  }, [state.q])

  if (!config.search) return null
  const write = (value: string) => {
    setText(value)
    onStateChange(withSearch(state, value))
  }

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
        onChange={(event) => write(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || text === '') return
          // Only the text goes: a drawer or a dialog around the list stays open.
          event.preventDefault()
          event.stopPropagation()
          write('')
        }}
        className="search-plain h-9 w-full rounded-lg border border-field-line bg-surface ps-8 pe-8 text-body text-text placeholder:text-text-3 hover:border-field-hover-border focus:border-ui focus:shadow-(--shadow-field-focus) focus:outline-hidden pointer-coarse:h-11 pointer-coarse:text-base"
      />
      {text !== '' && (
        <Tooltip content={labels.clearSearch} hideOnTouch>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              write('')
              input.current?.focus()
            }}
            className="absolute end-1.5 flex size-6 items-center justify-center rounded-md text-text-3 hover:bg-surface-hover hover:text-text pointer-coarse:size-8"
          >
            {DataIcons.x}
          </button>
        </Tooltip>
      )}
    </div>
  )
}
