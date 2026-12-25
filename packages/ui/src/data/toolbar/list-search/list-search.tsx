import { useEffect, useRef, useState } from 'react'
import { Tooltip } from '../../../overlays/overlays'
import type { ListConfig } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels, ListState } from '../../data-list/data-list.types'
import { withSearch } from '../../state/list-state/list-state'

export type ListSearchProps<Row> = {
  config: ListConfig<Row>
  state: ListState
  onStateChange: (next: ListState) => void
  labels: DataListLabels
}

// docs/design/patterns.md, Lists, Toolbar: the table's search, max 320 px, on the white surface (`--surface`) while the
// other fields keep their fill. Every keystroke is the next state, from page 1, as in the prototype. Esc and its own ×
// («Vaciar búsqueda», a button of its own) clear it in every browser: Firefox draws no ×, and the browser's is hidden.
export function ListSearch<Row>({ config, state, onStateChange, labels }: ListSearchProps<Row>) {
  const [text, setText] = useState(state.q)
  const input = useRef<HTMLInputElement>(null)
  // What the box has sent and the page has not given back yet: its own echo leaves the typing alone.
  const sent = useRef<string[]>([])

  // A search changed from elsewhere («Borrar búsqueda», «Restablecer tabla», the URL) shows, even while typing.
  useEffect(() => {
    const echo = sent.current.indexOf(state.q)
    if (echo >= 0) {
      sent.current = sent.current.slice(echo + 1)
      return
    }
    sent.current = []
    setText(state.q)
  }, [state.q])

  if (!config.search) return null
  const write = (value: string) => {
    setText(value)
    if (value === state.q) return
    sent.current.push(value)
    onStateChange(withSearch(state, value))
  }

  return (
    // Its basis is the least it takes, not the width the font gives an input: with it the buttons would wrap on a phone.
    <div className="relative flex min-w-40 max-w-80 grow basis-40 items-center">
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
        className="search-plain h-9 w-full rounded-lg border border-field-line bg-surface ps-8 pe-8 text-body text-text placeholder:text-text-3 hover:border-field-hover-border focus:border-ui focus:shadow-(--shadow-field-focus) focus:outline-hidden pointer-coarse:h-11 pointer-coarse:pe-11 pointer-coarse:text-base"
      />
      {text !== '' && (
        <Tooltip content={labels.clearSearchInput} hideOnTouch>
          <button
            type="button"
            aria-label={labels.clearSearchInput}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              write('')
              input.current?.focus()
            }}
            className="absolute end-1.5 flex size-6 items-center justify-center rounded-md text-text-3 hover:bg-surface-hover hover:text-text focus-visible:outline-2 focus-visible:outline-ui pointer-coarse:end-0 pointer-coarse:size-11"
          >
            {DataIcons.x}
          </button>
        </Tooltip>
      )}
    </div>
  )
}
