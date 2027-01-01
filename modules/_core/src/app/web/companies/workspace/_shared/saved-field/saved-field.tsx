import { AutoField, type AutoFieldHandle, type AutoFieldProps } from '@workampo/ui/forms'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { type SavedDatum, useSavedDatum } from './saved-field.hook'

type Options = Parameters<ReturnType<typeof useSavedDatum>>[0]

// The field that saves itself, as every screen uses it (`pnpm check:repo` refuses `AutoField` anywhere else):
// the screen says how the value is sent and what to say once saved; the ✓, the toast, «Deshacer» and the notice that
// someone else changed it come with it.
export function SavedField({
  slug,
  send,
  saved,
  refusals,
  labels,
  ...field
}: Omit<AutoFieldProps, 'onSave' | 'handle'> & {
  // None for what is of the person, not of a company.
  slug?: string
  // `error` when the value is refused before it is sent. `from` is what the field held when its edit began, for the
  // hook that sends it with its version (`saveOnVersion`).
  send: (value: string, from: string | null) => Promise<SavedDatum | { error: string }>
} & Pick<Options, 'saved' | 'refusals'>) {
  const { t } = useTranslation('common')
  const save = useSavedDatum(slug)
  const handle = useRef<AutoFieldHandle>(null)
  const undoing = useRef<Promise<void>>(undefined)

  return (
    <AutoField
      {...field}
      labels={{ ...labels, keepMine: t('save.keep_mine'), keepTheirs: t('save.keep_theirs') }}
      handle={handle}
      onSave={(value) => {
        // Kept now: the answer can come with the field gone.
        const control = handle.current

        return save({
          send: async () => {
            // The undo of the change before goes first: what it puts back is not someone else's.
            await undoing.current

            return send(value, control?.editedFrom() ?? null)
          },
          saved,
          refusals,
          onUndo: (undo) => {
            undoing.current = undo
          },
          onUndone: () => handle.current?.putBack(),
        })
      }}
    />
  )
}
