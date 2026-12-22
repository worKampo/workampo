import { type DragEvent, useId, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'
import { reportMisuse, useEditSurface } from '../../forms/forms'
import { Menu, MenuContent, MenuItem, MenuTrigger, Tooltip } from '../../overlays/overlays'
import { Avatar } from '../avatar/avatar'
import { ContentIcons } from '../content-icons'
import type { AutoAvatarLabels, AutoAvatarSave } from './_shared/auto-avatar-types'
import { AvatarCamera, RADIUS } from './_shared/avatar-camera'
import { ACCEPT, useAvatarSave } from './_shared/use-avatar-save'

// docs/design/components.md, "Avatar that changes its image": the avatar as a button. Read-only, the plain avatar.
export function AutoAvatar({
  kind,
  name,
  src,
  size = 'md',
  onSave,
  readOnly = false,
  labels,
}: {
  kind: 'person' | 'company'
  name: string
  src?: string | undefined
  size?: 'md' | 'lg'
  onSave: AutoAvatarSave
  readOnly?: boolean | undefined
  labels: AutoAvatarLabels
}) {
  const surface = useEditSurface()
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const { busy, done, error, submit } = useAvatarSave({ onSave, labels })
  const errorId = useId()

  if (surface?.type === 'form') {
    reportMisuse('AutoAvatar inside a form: there the data save together, use a plain Avatar.')
  }

  if (readOnly || surface?.readOnly) return <Avatar kind={kind} name={name} src={src} size={size} />

  const pick = () => input.current?.click()
  const drag = (event: DragEvent) => {
    event.preventDefault()
    setDragging(event.type !== 'dragleave')
  }
  const button = (
    <button
      type="button"
      aria-label={labels.change}
      aria-busy={busy || undefined}
      aria-describedby={error ? errorId : undefined}
      onClick={src ? undefined : pick}
      onDragEnter={drag}
      onDragOver={drag}
      onDragLeave={drag}
      onDrop={(event) => {
        drag(event)
        setDragging(false)
        const file = event.dataTransfer.files[0]
        if (file) void submit(file)
      }}
      className={cx(
        'group relative inline-flex shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
        RADIUS[kind][size],
      )}
    >
      <Avatar kind={kind} name={name} src={src} size={size} />
      <AvatarCamera radius={RADIUS[kind][size]} dragging={dragging} />
    </button>
  )

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void submit(file)
        }}
      />
      <span className="relative inline-flex shrink-0">
        {src ? (
          <Menu>
            <Tooltip content={labels.change} hideOnTouch>
              <MenuTrigger asChild>{button}</MenuTrigger>
            </Tooltip>
            <MenuContent align="start">
              <MenuItem onSelect={pick}>{labels.change}</MenuItem>
              <MenuItem className="text-neg" onSelect={() => void submit(null)}>
                {labels.remove}
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : (
          <Tooltip content={labels.change} hideOnTouch>
            {button}
          </Tooltip>
        )}
        {/* Outside the button, so its name stays «Cambiar imagen»; at its corner. */}
        {/* Always there and empty until saved: a live region added with its text is often not announced. */}
        <span
          role="status"
          className={cx(
            'pointer-events-none absolute -end-1 -top-1 grid size-5 place-items-center text-pos',
            done && 'rounded-full border border-border bg-surface',
          )}
        >
          {done && (
            <>
              <span aria-hidden="true" className="contents">
                {ContentIcons.saved}
              </span>
              <span className="sr-only">{labels.saved}</span>
            </>
          )}
        </span>
      </span>
      {error && (
        <p id={errorId} role="alert" className="max-w-60 text-xs text-neg">
          {error}
        </p>
      )}
    </span>
  )
}
