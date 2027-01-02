import { Field, SuggestInput } from '@workampo/ui/forms'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

// A company or a person: what the field shows tells two of the same name apart.
export type Picked = { id: string; name: string; label: string }

// A field to look for one among many: it suggests what matches, and only what is chosen from there counts.
export function PickField({
  label,
  placeholder,
  disabled,
  found,
  picked,
  onSearch,
  onPick,
}: {
  label: string
  placeholder: string
  disabled?: boolean
  found: Picked[]
  picked: Picked | null
  onSearch: (text: string) => void
  onPick: (picked: Picked | null) => void
}) {
  const { t } = useTranslation('backoffice')
  const [text, setText] = useState('')
  const [left, setLeft] = useState(false)

  return (
    <Field
      label={label}
      error={left && text.trim() !== '' && !picked && t('platform_settings.create.pick_from_list')}
    >
      {(control) => (
        <SuggestInput
          control={control}
          required
          disabled={disabled}
          placeholder={placeholder}
          value={text}
          suggestions={found.map((one) => one.label)}
          onFocus={() => setLeft(false)}
          onBlur={() => setLeft(true)}
          onChange={(next) => {
            setText(next)
            onSearch(next)
            // Written whole is as good as chosen.
            onPick(found.find((one) => one.label === next) ?? null)
          }}
        />
      )}
    </Field>
  )
}
