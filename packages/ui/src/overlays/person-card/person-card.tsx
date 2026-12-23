import type { ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import { Avatar } from '../../content/avatar/avatar'
import { canPop, usePersonCard } from './person-card.floating'

// docs/design/components.md, "Person card": a person's avatar that opens who they are, by hover, press or keyboard. The
// card is drawn next to the avatar, not in a portal, so Tab goes from one to the other; `children` (a
// `PersonSummary`) mounts when it opens, which is when the app asks for its data.
export function PersonCard({
  name,
  src,
  size,
  label,
  children,
}: {
  name: string | undefined
  src?: string | undefined
  size?: 'sm' | 'md' | 'lg'
  // The name of the button and of the card: «Resumen de Nora Puig».
  label: string
  children: ReactNode
}) {
  const { isShown, trigger, card, hover, press, leave } = usePersonCard()

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only follows the pointer and the focus over its button and its card
    <span className="inline-flex shrink-0" {...hover} onBlur={leave}>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={isShown}
        onClick={press}
        className="relative inline-flex cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui pointer-coarse:after:absolute pointer-coarse:after:-inset-1.5"
      >
        <Avatar kind="person" name={name} src={src} {...(size && { size })} />
      </button>
      {isShown && (
        // biome-ignore lint/a11y/useKeyWithClickEvents: no action of its own; it keeps a press on the card from the row it is in
        <div
          ref={card}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          {...(canPop() && { popover: 'manual' as const })}
          onClick={(event) => event.stopPropagation()}
          className={cx(
            'fixed inset-auto z-50 m-0 max-h-(--person-card-max) w-person-card cursor-default flex-col overflow-visible rounded-xl border border-border bg-surface text-start text-sm font-normal whitespace-normal text-text-1 shadow-(--shadow-pop) outline-none',
            'flex menu-side motion-safe:animate-menu',
          )}
        >
          {/* What scrolls is inside: the card itself holds the tooltip of its copy button, which may not be cut. */}
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4">{children}</div>
        </div>
      )}
    </span>
  )
}
