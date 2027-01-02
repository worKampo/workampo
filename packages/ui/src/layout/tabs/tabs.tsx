import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react'
import { cx } from '../../_shared/cx'
import { LayoutIcons } from '../layout-icons'

const NOTICES = { info: 'text-info', warning: 'text-warn-text', danger: 'text-neg' }

// `notice`: a sign that something inside needs a look, and what it is, which assistive tech reads after the label.
// `info` is a dot: nothing is wrong, something waits for an answer.
type TabItem = {
  id: string
  label: string
  notice?: { tone: keyof typeof NOTICES; text: string } | undefined
}

// docs/design/components.md, "Tabs": controlled, with automatic activation (an arrow key selects). Its children
// are the panel of the selected tab. `idPrefix` fixes the ids when a page needs stable ones.
export function Tabs({
  items,
  value,
  onChange,
  label,
  idPrefix,
  children,
}: {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  label: string
  idPrefix?: string
  children?: ReactNode
}) {
  const generated = useId()
  const prefix = idPrefix ?? generated
  const tabId = (id: string) => `${prefix}-tab-${id}`
  const panelId = `${prefix}-panel`
  const list = useRef<HTMLDivElement>(null)

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const at = items.findIndex((item) => item.id === value)
    const last = items.length - 1
    const target = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at <= 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    const next = items[target]
    if (!next) return
    event.preventDefault()
    onChange(next.id)
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus()
  }

  return (
    <div>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex h-9 overflow-x-auto border-border border-b"
      >
        {items.map((item) => {
          const selected = item.id === value
          return (
            <button
              key={item.id}
              id={tabId(item.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              className={cx(
                '-mb-px shrink-0 border-b-2 px-3 text-body whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui',
                selected
                  ? 'border-text font-semibold text-text'
                  : 'border-transparent text-text-2 hover:text-text',
              )}
            >
              {item.label}
              {item.notice && (
                <span
                  className={cx(
                    'ms-1.5 inline-flex',
                    item.notice.tone === 'info' ? 'align-middle' : 'align-text-bottom',
                    NOTICES[item.notice.tone],
                  )}
                >
                  {item.notice.tone === 'info' ? LayoutIcons.dot : LayoutIcons.notice}
                  <span className="sr-only">, {item.notice.text}</span>
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(value)}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the panel is a stop for keyboard users, per the pattern
        tabIndex={0}
        className="pt-6 max-sm:pt-4"
      >
        {children}
      </div>
    </div>
  )
}
