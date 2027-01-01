import { AutoSelect, type AutoSelectHandle, type AutoSelectProps } from '@workampo/ui/forms'
import { useRef } from 'react'
import { type SavedChange, useSavedDatum } from './saved-field.hook'

// The select that saves itself, as every screen of a company uses it: `change` says how the value chosen is sent and what
// to say once saved; the ✓, the toast and «Deshacer» come with it. With `retry`, a failure offers
// «Reintentar»: the control chooses the same value again, so it ends with its ✓ too. `send` gets what the select held when it was chosen, for the hook
// that sends it with its version (`saveOnVersion`); someone else's value then shows with its notice.
export function SavedSelect({
  slug,
  change,
  retry = false,
  ...select
}: Omit<AutoSelectProps, 'onSave' | 'handle'> & {
  slug: string
  change: (value: string) => Omit<SavedChange, 'retry' | 'picked' | 'send'> & {
    send: (from: string | null) => ReturnType<SavedChange['send']>
  }
  retry?: boolean
}) {
  const save = useSavedDatum(slug)
  const handle = useRef<AutoSelectHandle>(null)

  const onSave = (value: string) => {
    // Kept now: the toast can outlive the control, when the person goes to another page.
    const control = handle.current

    const { send, ...rest } = change(value)

    return save({
      ...rest,
      send: () => send(control?.editedFrom() ?? null),
      picked: true,
      retry: retry ? () => control?.choose(value) : undefined,
    })
  }

  return <AutoSelect {...select} handle={handle} onSave={onSave} />
}
