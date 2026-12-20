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
  // What was just saved, until the screen passes it back as `value`.
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null)
  const saving = useRef(false)
  const escaping = useRef(false)
  const mounted = useRef(true)
  // The last text typed (null after Esc): an answer that finds it changed leaves the person's edit alone.
  const latest = useRef<string | null>(null)
  const piece = useId()
  const report = useEditSurface()?.report
  // Once the screen passes something other than what was there before the save, the screen is right.
  if (pending && value !== pending.from) setPending(null)
  const saved = pending ? pending.to : value
  const shown = draft ?? saved
  const dirty = draft !== null && draft.trim() !== saved
  const current = useRef(saved)
  current.current = saved
  const controlId = useRef<string | undefined>(undefined)

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    report?.(piece, dirty)

    return () => report?.(piece, false)
  }, [report, piece, dirty])

  const commit = async (raw: string) => {
    if (saving.current || escaping.current) return
    const next = raw.trim()
    if (next === current.current) {
      setDraft(null)
      setError(null)
      return
    }
    saving.current = true
    latest.current = raw
    const result = await onSave(next).catch((): AutoFieldResult => ({ status: 'failed' }))
    saving.current = false
    if (!mounted.current) return
    const edited = latest.current !== raw
    if (result.status === 'saved') {
      current.current = next
      setPending({ from: value, to: next })
    }
    if (edited) {
      // The person left before the answer: what they typed last saves now. Still in the field, leaving saves it.
      const typed = latest.current
      const field = controlId.current ? document.getElementById(controlId.current) : null
      if (typed !== null && document.activeElement !== field) void commit(typed)
      return
    }
    if (result.status === 'invalid') {
      setDraft(raw)
      setError(result.error)
      return
    }
    // Saved, or failed (the toast says it): the field shows the saved value again.
    setDraft(null)
    setError(null)
  }

  return (
    <Field label={label} help={help} error={error}>
      {(control) => {
        controlId.current = control.id

        return (
          <SuggestInput
            control={control}
            value={shown}
            suggestions={suggestions}
            maxLength={maxLength}
            onChange={(text) => {
              latest.current = text
              setDraft(text)
              setError(null)
            }}
            onPick={(text) => void commit(text)}
            onCommit={(text) => void commit(text)}
            onCancel={() => {
              escaping.current = true
              latest.current = null
              setDraft(null)
              setError(null)
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
              escaping.current = false
            }}
          />
        )
      }}
    </Field>
  )
}
