import {
  type AutoFieldResult,
  DataField,
  EditSurface,
  Field,
  useEditSurface,
} from '@workampo/ui/forms'
import { useEffect, useId, useRef, useState } from 'react'
import { SuggestInput } from '../../../../_shared/suggest/suggest-input'

type Props = {
  label: string
  value: string
  suggestions: string[]
  help?: string
  maxLength?: number
  readOnly?: boolean
  onSave: (text: string) => Promise<AutoFieldResult>
}

// A text with suggestions that saves by itself, like the design system's field that saves itself: Enter, a pick or
// leaving the field saves; Esc puts back what was there; a refused text stays with its message.
export function AutoSuggestField({ readOnly, ...props }: Props) {
  if (readOnly) return <DataField label={props.label}>{props.value}</DataField>

  // The suggest input is a loose input: a form surface of its own lets it be, and tells the record what is unsaved.
  return (
    <EditSurface type="form">
      <Editable {...props} />
    </EditSurface>
  )
}

function Editable({ label, value, suggestions, help, maxLength, onSave }: Omit<Props, 'readOnly'>) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const saving = useRef(false)
  const escaping = useRef(false)
  const piece = useId()
  const report = useEditSurface()?.report
  const shown = draft ?? value
  const dirty = draft !== null && draft.trim() !== value

  useEffect(() => {
    report?.(piece, dirty)

    return () => report?.(piece, false)
  }, [report, piece, dirty])

  const commit = async (text: string) => {
    if (saving.current || escaping.current) return
    const next = text.trim()
    if (next === value) {
      setDraft(null)
      setError(null)
      return
    }
    saving.current = true
    const result = await onSave(next).catch((): AutoFieldResult => ({ status: 'failed' }))
    saving.current = false
    if (result.status === 'saved') {
      setDraft(next)
      setError(null)
    } else if (result.status === 'invalid') {
      setDraft(text)
      setError(result.error)
    }
  }

  return (
    <Field label={label} help={help} error={error}>
      {(control) => (
        <SuggestInput
          control={control}
          value={shown}
          suggestions={suggestions}
          maxLength={maxLength}
          onChange={(text) => {
            setDraft(text)
            setError(null)
          }}
          onPick={(text) => void commit(text)}
          onCommit={(text) => void commit(text)}
          onCancel={() => {
            escaping.current = true
            setDraft(null)
            setError(null)
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
            escaping.current = false
          }}
        />
      )}
    </Field>
  )
}
