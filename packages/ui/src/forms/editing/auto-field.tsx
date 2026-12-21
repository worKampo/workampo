import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { cx } from '../../_shared/cx'
import { Field } from '../field'
import { Input } from '../input'
import { leavesToQuestion, normalizer, useMounted } from './auto-field-parts/guard'
import { AutoFieldSlot } from './auto-field-parts/slot'
import type { AutoFieldProps, AutoFieldResult } from './auto-field-parts/types'
import { DataField } from './data-field'
import { reportMisuse, useEditSurface, usePendingReport } from './edit-surface'
import { SelfSaving } from './self-saving'

const SAVED_MS = 1500

// docs/design/components.md, "Field that saves itself": one datum of a record or a settings page that saves on its own.
export function AutoField(props: AutoFieldProps) {
  const surface = useEditSurface()

  if (surface?.type === 'form') {
    reportMisuse('AutoField inside a form: there the data save together, use a Field.')
  }
  if (props.readOnly || surface?.readOnly) {
    return <DataField label={props.label}>{props.value}</DataField>
  }
  return (
    <SelfSaving>
      <EditableAutoField {...props} />
    </SelfSaving>
  )
}

function EditableAutoField({
  label,
  value,
  onSave,
  help,
  placeholder,
  maxLength,
  keepSpaces = false,
  labels,
}: AutoFieldProps) {
  const normalize = normalizer(keepSpaces)
  const input = useRef<HTMLInputElement>(null)
  const hintId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  // What was just saved, until the screen passes it back as `value`.
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null)
  const saving = useRef(false)
  // The last text typed (null after Esc): an answer that finds it changed leaves the person's edit alone.
  const latest = useRef<string | null>(null)
  const escaping = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const mounted = useMounted()
  useEffect(() => () => clearTimeout(timer.current), [])
  // Once the screen passes something other than what was there before the save, the screen is right.
  if (pending && value !== pending.from) setPending(null)
  const saved = pending ? pending.to : value
  const shown = draft ?? saved
  const dirty = normalize(shown) !== normalize(saved)
  // What a blur that Enter causes must already compare against: the closure's `saved` is the old one.
  const current = useRef(saved)
  current.current = saved
  // Typed and not saved: closing the record around it asks first.
  usePendingReport(dirty)
  const showKeys = dirty || error !== null
  // A refused value shows only ✕.
  let keys: 'none' | 'discard' | 'both' = 'none'
  if (showKeys) keys = error ? 'discard' : 'both'

  const commit = async (raw: string, fromEnter: boolean) => {
    if (saving.current) return
    const next = normalize(raw)
    if (next === normalize(current.current)) {
      setDraft(null)
      setError(null)
      return
    }
    saving.current = true
    latest.current = raw
    setDone(false) // a new attempt: the ✓ of the one before is over
    clearTimeout(timer.current)
    let result: AutoFieldResult
    try {
      result = await onSave(next)
    } catch {
      result = { status: 'failed' }
    } finally {
      saving.current = false
    }
    // Typed or put back meanwhile: the answer is about an older text.
    const edited = latest.current !== raw
    if (result.status === 'saved') {
      current.current = next
      setPending({ from: value, to: next })
      setDone(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setDone(false), SAVED_MS)
    }
    if (edited) {
      // The person left before the answer: what they typed last saves now. Still in the field, leaving saves it.
      const typed = latest.current
      if (typed !== null && mounted.current && document.activeElement !== input.current) {
        void commit(typed, false)
      }
      return
    }
    if (result.status === 'invalid') {
      // Enter keeps the focus in the field, where Esc cancels; a click away is left alone.
      setDraft(raw)
      setError(result.error)
      return
    }
    setDraft(null)
    setError(null)
    if (result.status === 'saved' && fromEnter) input.current?.blur()
  }

  // Esc and ✕: back to what is saved, saving nothing; the blur that follows is not a leave that saves.
  const discard = (field: HTMLInputElement) => {
    setDraft(null)
    setError(null)
    latest.current = null
    escaping.current = true
    field.blur()
    escaping.current = false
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
      discard(event.currentTarget)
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
              // On touch too: ✓ and ✕ show there, and the touch padding would hide the text under them.
              showKeys &&
                (error
                  ? 'focus:pe-9.5 pointer-coarse:focus:pe-9.5'
                  : 'focus:pe-16.5 pointer-coarse:focus:pe-16.5'),
            )}
            onChange={(event) => {
              latest.current = event.target.value
              setDraft(event.target.value)
              setError(null)
            }}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              if (escaping.current) return
              if (leavesToQuestion(event)) return
              void commit(event.currentTarget.value, false)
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
            onSave={() => {
              if (input.current) void commit(input.current.value, true)
            }}
            onDiscard={() => {
              if (input.current) discard(input.current)
            }}
          />
        </div>
      )}
    </Field>
  )
}
