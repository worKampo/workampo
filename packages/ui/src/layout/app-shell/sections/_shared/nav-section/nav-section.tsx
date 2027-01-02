import {
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { cx } from '../../../../../_shared/cx'
import { PlaceContext } from '../../../app-shell.place-context'
import type { NavCountValue } from '../../../items/_shared/nav-count'
import { NavItem } from '../../../items/_shared/nav-item'
import { SectionEnd } from '../section-end'
import { useSectionPeek } from '../use-section-peek'

// Matches `--motion-section`: how long the options stay mounted while they fold.
const FOLD_MS = 150

export type SectionOption = {
  href: string
  label: string
  current?: boolean
  /** The option the section itself opens; without one, its first. */
  landing?: boolean
  count?: NavCountValue | undefined
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
}

// A section of the menu: a button that opens and closes its options and never navigates. `open` is what the
// person decided; `undefined` means open only when it holds the current page. A mouse peek opens it without
// saying so. On the rail it is a link to its landing option. With no option, nothing is drawn. `count`: what waits in
// all its options, shown while they are not.
export function NavSection({
  id,
  icon,
  label,
  options,
  count,
  open,
  onOpenChange,
}: {
  id: string
  icon: ReactNode
  label: string
  options: SectionOption[]
  count?: NavCountValue | undefined
  open?: boolean | undefined
  onOpenChange?: (open: boolean) => void
}) {
  const { rail, menu } = useContext(PlaceContext)
  const listId = useId()
  const holdsCurrent = options.some((option) => option.current)
  const decided = open ?? holdsCurrent
  const list = useRef<HTMLDivElement>(null)
  const { peeking, handlers, stop } = useSectionPeek({
    closed: !decided && !menu,
    rail,
    options: list,
  })
  const expanded = decided || peeking
  const [lingering, setLingering] = useState(expanded)

  // The options mount folded and open one frame later, so the unfold has something to start from.
  const [entered, setEntered] = useState(expanded)

  useEffect(() => {
    if (!expanded) {
      setEntered(false)
      return
    }
    setLingering(true)
    const frame = window.requestAnimationFrame(() => setEntered(true))
    return () => window.cancelAnimationFrame(frame)
  }, [expanded])

  useEffect(() => {
    if (expanded) return
    const timer = window.setTimeout(() => setLingering(false), FOLD_MS)
    return () => window.clearTimeout(timer)
  }, [expanded])

  // The rail link and the header button are the same place: the focus goes to the one that replaces the other.
  const railLink = useRef<HTMLAnchorElement>(null)
  const header = useRef<HTMLButtonElement>(null)
  const focused = useRef(false)
  const folded = useRef(rail)
  useLayoutEffect(() => {
    if (folded.current === rail) return
    folded.current = rail
    if (focused.current) (rail ? railLink : header).current?.focus()
  }, [rail])

  const hasFocus = () => {
    const active = document.activeElement
    return (
      active !== null &&
      (active === railLink.current || active === header.current || !!list.current?.contains(active))
    )
  }

  // A removal does not say where the focus goes: only a blur that leaves the element connected is a real one,
  // and a move between this section's own controls keeps it.
  const track = {
    onFocus: () => {
      focused.current = true
    },
    onBlur: (event: { target: EventTarget }) => {
      const element = event.target as Element
      queueMicrotask(() => {
        if (element.isConnected) focused.current = hasFocus()
      })
    },
  }

  const landing = options.find((option) => option.landing) ?? options[0]
  if (!landing) return null

  if (rail)
    return (
      <NavItem
        ref={railLink}
        {...track}
        href={landing.href}
        onClick={landing.onClick}
        icon={icon}
        label={label}
        current={holdsCurrent}
        count={count}
      />
    )

  const toggle = () => {
    stop()
    onOpenChange?.(peeking && !decided ? true : !decided)
  }
  const mounted = expanded || lingering
  const marked = holdsCurrent && !expanded

  return (
    <div id={id} {...handlers} className="flex flex-col gap-1">
      <button
        ref={header}
        {...track}
        type="button"
        aria-expanded={expanded}
        aria-controls={mounted ? listId : undefined}
        onClick={toggle}
        className={cx(
          'flex w-full items-center gap-3 rounded-lg px-2.5 text-start text-body hover:text-text',
          menu ? 'h-11' : 'h-9 max-lg:h-11',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
          'after:absolute after:end-0 after:h-4 after:rounded-s-xs',
          marked
            ? 'font-semibold text-text after:border-e-3 after:border-ui'
            : 'text-text-1 hover:after:border-e-3 hover:after:border-nav-mark',
        )}
      >
        <span
          className={cx(
            'flex size-4 shrink-0 items-center justify-center',
            !marked && 'text-text-2',
          )}
        >
          {icon}
        </span>
        <span className="truncate">{label}</span>
        <SectionEnd expanded={expanded} count={count} />
      </button>
      {mounted && (
        <div
          ref={list}
          id={listId}
          inert={!expanded}
          data-open={expanded && entered ? '' : undefined}
          className="nav-section-fold"
        >
          <div className="-mx-1 flex min-h-0 flex-col gap-1 overflow-hidden px-1">
            {options.map((option) => (
              <NavItem
                key={option.href}
                {...track}
                href={option.href}
                onClick={option.onClick}
                label={option.label}
                current={option.current ?? false}
                count={option.count}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
