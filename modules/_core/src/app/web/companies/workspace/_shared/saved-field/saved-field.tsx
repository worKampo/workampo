import { AutoField, type AutoFieldHandle, type AutoFieldProps } from '@workampo/ui/forms'
import { useRef } from 'react'
import { type SavedDatum, useSavedDatum } from './saved-field.hook'

type Options = Parameters<ReturnType<typeof useSavedDatum>>[0]

// The field that saves itself, as every screen uses it (`pnpm check:repo` refuses `AutoField` anywhere else):
// the screen says how the value is sent and what to say once saved; the ✓, the toast and «Deshacer» come with it.
export function SavedField({
  slug,
  send,
  saved,
  refusals,
  ...field
}: Omit<AutoFieldProps, 'onSave' | 'handle'> & {
  // None for what is of the person, not of a company.
  slug?: string
  // `error` when the value is refused before it is sent.
  send: (value: string) => Promise<SavedDatum | { error: string }>
} & Pick<Options, 'saved' | 'refusals'>) {
  const save = useSavedDatum(slug)
  const handle = useRef<AutoFieldHandle>(null)

  return (
    <AutoField
      {...field}
      handle={handle}
      onSave={(value) =>
        save({
          send: () => send(value),
          saved,
          refusals,
          onUndone: () => handle.current?.putBack(),
        })
      }
    />
  )
}
