import { type ComponentProps, type FormEvent, type ReactNode, useEffect, useRef } from 'react'
import { EditSurface, useEditSurface } from './editing/edit-surface'

const FIELDS =
  'input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)'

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
    if (!focus) return
    // A field that is not rendered refuses the focus: go on to the next one.
    for (const field of ref.current?.querySelectorAll<HTMLElement>(FIELDS) ?? []) {
      if (field.closest('[hidden], [inert]')) continue
      field.focus()
      if (document.activeElement === field) return
    }
  }, [focus])

  // After the caller's handler and the screen's update, the focus goes to the first field it marked invalid.
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget
    await (onSubmit as ((event: FormEvent<HTMLFormElement>) => unknown) | undefined)?.(event)
    setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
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

// The form's buttons, right-aligned in reading order (secondary, then primary); they wrap on a narrow screen.
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2">{children}</div>
}
