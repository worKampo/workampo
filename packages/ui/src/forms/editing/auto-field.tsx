import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'
import { Field } from '../field'
import { Input } from '../input'
import { AutoFieldSlot } from './auto-field-slot'
import { DataField } from './data-field'
import { useEditSurface } from './edit-surface'

export type AutoFieldResult =
  | { status: 'saved' }
  | { status: 'invalid'; error: string }
  | { status: 'failed' }

export type AutoFieldLabels = { edit: string; hint: string; saved: string }

export type AutoFieldProps = {
  label: string
  value: string
  onSave: (value: string) => Promise<AutoFieldResult> | AutoFieldResult
  readOnly?: boolean
  help?: string
  placeholder?: string
  maxLength?: number
  labels: AutoFieldLabels
}

const SAVED_MS = 1500

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ')

// Vite sets the environment: a test run throws, development logs, production does nothing.
function misuse(type: string) {
  const message = `AutoField inside a ${type}: there the data save together, use a Field.`
  if (import.meta.env?.MODE === 'test') throw new Error(message)
  if (import.meta.env?.DEV) console.error(message)
}

// docs/design/components.md, "Field that saves itself": one loose option of a settings page that saves on its own.
export function AutoField(props: AutoFieldProps) {
  const surface = useEditSurface()

  if (surface && surface.type !== 'settings') misuse(surface.type)
  if (props.readOnly || surface?.readOnly) {
    return <DataField label={props.label}>{props.value}</DataField>
  }
  return <EditableAutoField {...props} />
}

function EditableAutoField({
  label,
  value,
  onSave,
  help,
  placeholder,
  maxLength,
  labels,
}: AutoFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const hintId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  // What was just saved, until the screen passes it back as `value`.
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null)
  const saving = useRef(false)
  const escaping = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const saved = pending && pending.from === value ? pending.to : value
  const shown = draft ?? saved
  const dirty = normalize(shown) !== normalize(saved)
  // What a blur that Enter causes must already compare against: the closure's `saved` is the old one.
  const current = useRef(saved)
  current.current = saved
  const showKeys = dirty || error !== null
  // A refused value shows only Esc.
  let keys: 'none' | 'esc' | 'both' = 'none'
  if (showKeys) keys = error ? 'esc' : 'both'

  const commit = async (raw: string, fromEnter: boolean) => {
    if (saving.current) return
    const next = normalize(raw)
    if (next === normalize(current.current)) {
      setDraft(null)
      setError(null)
      return
    }
    saving.current = true
    let result: AutoFieldResult
    try {
      result = await onSave(next)
    } catch {
      result = { status: 'failed' }
    } finally {
      saving.current = false
    }
    if (result.status === 'invalid') {
      setDraft(raw)
      setError(result.error)
      // From Enter the focus stays, where Esc cancels; leaving by a click lets it go.
      if (fromEnter) input.current?.focus()
      return
    }
    setDraft(null)
    setError(null)
    if (result.status === 'saved') {
      current.current = next
      setPending({ from: value, to: next })
      setDone(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setDone(false), SAVED_MS)
      if (fromEnter) input.current?.blur()
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void commit(event.currentTarget.value, true)
    } else if (event.key === 'Escape') {
      // Clean, Esc is the dialog's or the page's: it closes what is around the field.
      if (!dirty && error === null) return
      event.preventDefault()
      event.stopPropagation()
      setDraft(null)
      setError(null)
      escaping.current = true
      event.currentTarget.blur()
      escaping.current = false
    }
  }

  return (
    <Field label={label} help={help || undefined} error={error}>
      {(control) => (
        <div className="group relative">
          <Input
            {...control}
            ref={input}
            type="text"
            dir="auto"
            value={shown}
            placeholder={placeholder}
            maxLength={maxLength}
            aria-describedby={cx(control['aria-describedby'], hintId) || undefined}
            className={cx(
              'pe-9 pointer-coarse:pe-3',
              showKeys && (error ? 'focus:pe-14' : 'focus:pe-23'),
              showKeys && 'pointer-coarse:focus:pe-3',
            )}
            onChange={(event) => {
              setDraft(event.target.value)
              setError(null)
            }}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              if (!escaping.current) void commit(event.currentTarget.value, false)
            }}
          />
          <span id={hintId} className="sr-only">
            {labels.hint}
          </span>
          <AutoFieldSlot
            keys={keys}
            done={done && !dirty}
            labels={labels}
            onEdit={() => input.current?.focus()}
          />
        </div>
      )}
    </Field>
  )
}
