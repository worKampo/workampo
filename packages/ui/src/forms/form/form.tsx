import { type ComponentProps, type FormEvent, type ReactNode, useEffect, useRef } from 'react'
import { cx } from '../../_shared/cx'
import { EditSurface, useEditSurface } from '../editing/edit-surface/edit-surface'

const FIELDS =
  'input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)'

const INVALID =
  ':is(input, select, textarea, button, [tabindex])[aria-invalid="true"]:not(:disabled)'

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as PromiseLike<unknown> | undefined)?.then === 'function'

// A field that is not rendered refuses the focus: go on to the next one.
function focusFirst(root: HTMLElement, selector: string) {
  for (const field of root.querySelectorAll<HTMLElement>(selector)) {
    if (field.closest('[hidden], [inert]')) continue
    field.focus()
    if (document.activeElement === field) return
  }
}

export const focusFirstField = (root: HTMLElement) => focusFirst(root, FIELDS)

// Our own validation (Zod) shows the messages, so the browser's is off; fields stack 16 px apart.
// A form is the page's task, so its first field takes the focus (components.md, Forms); a form
// that is not, such as a list's filters, passes focusFirstField={false}.
export function Form({
  focusFirstField = true,
  onSubmit,
  ...props
}: Omit<ComponentProps<'form'>, 'className' | 'noValidate' | 'ref'> & {
  focusFirstField?: boolean
}) {
  const ref = useRef<HTMLFormElement>(null)
  // A record is read first: its form does not take the focus (components.md, Edit surface).
  const surface = useEditSurface()
  const focus = focusFirstField && surface?.type !== 'record'

  useEffect(() => {
    if (focus && ref.current) focusFirst(ref.current, FIELDS)
  }, [focus])

  // The caller's handler runs at once (its exceptions are its own); the screen's update is awaited only if it
  // returns a promise. Then the focus goes to the first field it marked invalid, unless the screen moved it.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget
    const before = document.activeElement
    const result = (onSubmit as ((event: FormEvent<HTMLFormElement>) => unknown) | undefined)?.(
      event,
    )
    const focusInvalid = () =>
      setTimeout(() => {
        const now = document.activeElement
        if (now !== before && now !== document.body) return
        focusFirst(form, INVALID)
      }, 0)

    if (isThenable(result)) {
      result.then(focusInvalid, (error: unknown) => {
        focusInvalid()
        throw error
      })
    } else {
      focusInvalid()
    }
  }

  const element = (
    <form {...props} ref={ref} noValidate onSubmit={submit} className="flex flex-col gap-4" />
  )

  // In a record or a settings page a form is a form surface of its own: its data save together.
  if (surface && surface.type !== 'form') {
    return (
      <EditSurface type="form" readOnly={surface.readOnly}>
        {element}
      </EditSurface>
    )
  }

  return element
}

// The form's buttons, right-aligned in reading order (secondary, then primary); they wrap on a narrow screen. In a short
// form inside a banner they go at the start, primary first (ticket 829).
export function FormActions({ start = false, children }: { start?: boolean; children: ReactNode }) {
  return (
    <div className={cx('flex flex-wrap gap-2', start ? 'justify-start' : 'justify-end')}>
      {children}
    </div>
  )
}
