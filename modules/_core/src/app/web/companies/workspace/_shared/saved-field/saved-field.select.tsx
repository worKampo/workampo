import { AutoSelect, type AutoSelectProps } from '@workampo/ui/forms'
import { type SavedChange, useSavedDatum } from './saved-field.hook'

// The select that saves itself, as every screen of a company uses it: `change` says how the value chosen is sent and what
// to say once saved; the ✓, the toast and «Deshacer» come with it.
export function SavedSelect({
  slug,
  change,
  ...select
}: Omit<AutoSelectProps, 'onSave'> & {
  slug: string
  change: (value: string) => SavedChange
}) {
  const save = useSavedDatum(slug)

  return <AutoSelect {...select} onSave={(value) => save(change(value))} />
}
