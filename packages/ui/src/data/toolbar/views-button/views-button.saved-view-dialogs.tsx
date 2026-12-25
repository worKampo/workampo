import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { Button } from '../../../actions/actions'
import { Banner } from '../../../feedback/feedback'
import { Field, Input } from '../../../forms/forms'
import { AlertDialog, PlainDialog } from '../../../overlays/overlays'
import type { ListView } from '../../config/_shared/list-config'
import type { DataListLabels } from '../../data-list/data-list.types'
import type { SavedViewQuestion, SavingViews } from './views-button.saved-views.hook'

const NAME_MAX = 40

type Labels = DataListLabels['savedViews']
type DialogProps = {
  question: SavedViewQuestion
  saving: SavingViews
  labels: Labels
  closeLabel: string
  returnFocus: () => HTMLElement | null
}

// By character, as the server counts them: an emoji is one.
const characters = (text: string) => Array.from(text)

// The name, its accents as the server counts them, with what fits of the text just put in it, which ends at the caret:
// what was after it is never lost. Not `maxLength`, which counts an emoji as two.
function fitName(input: HTMLInputElement) {
  const caret = input.selectionEnd ?? input.value.length
  const after = input.value.slice(caret).normalize('NFC')
  const room = Math.max(0, NAME_MAX - characters(after).length)
  const before = characters(input.value.slice(0, caret).normalize('NFC')).slice(0, room).join('')
  const name = before + after
  if (name !== input.value) {
    input.value = name
    input.setSelectionRange(before.length, before.length)
  }

  return name
}

const compared = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase()

// The name of a new view, or the new name of one.
function NameDialog({
  question,
  saving,
  labels,
  closeLabel,
  returnFocus,
  views,
}: DialogProps & { views: ListView[] }) {
  const renamed = question.kind === 'rename' ? question.view : undefined
  const [name, setName] = useState(renamed?.label ?? '')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const form = useId()
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])

  const wrong = () => {
    if (name.trim() === '') return labels.nameRequired
    const taken = views.some(
      (view) => view.id !== renamed?.id && compared(view.label) === compared(name),
    )

    return taken ? labels.nameTaken : undefined
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const refused = wrong()
    if (!refused) setBusy(true)
    const failed = refused ?? (await saving.name(name.trim()))
    setBusy(false)
    setError(failed)
    if (failed) input.current?.focus()
  }

  return (
    <PlainDialog
      title={renamed ? labels.renameTitle : labels.saveTitle}
      closeLabel={closeLabel}
      onCancel={saving.close}
      returnFocus={returnFocus}
      actions={
        <>
          <Button variant="secondary" onClick={saving.close}>
            {labels.cancel}
          </Button>
          <Button type="submit" form={form} aria-busy={busy || undefined}>
            {labels.confirmSave}
          </Button>
        </>
      }
    >
      <form id={form} noValidate onSubmit={(event) => void submit(event)}>
        <Field label={labels.name} count={`${characters(name).length} / ${NAME_MAX}`} error={error}>
          {(control) => (
            <Input
              {...control}
              ref={input}
              required
              autoComplete="off"
              value={name}
              onChange={(event) => {
                setName(fitName(event.target))
                setError(undefined)
              }}
            />
          )}
        </Field>
      </form>
    </PlainDialog>
  )
}

function RemoveDialog({ question, saving, labels, returnFocus }: DialogProps) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    if (busy) return
    setBusy(true)
    const failed = await saving.remove()
    setBusy(false)
    setError(failed)
  }

  return (
    <AlertDialog
      open
      title={labels.removeTitle(question.view.label)}
      description={labels.removeText}
      onCancel={saving.close}
      returnFocus={returnFocus}
      notice={error && <Banner variant="negative">{error}</Banner>}
      actions={
        <>
          <Button variant="secondary" onClick={saving.close}>
            {labels.cancel}
          </Button>
          <Button variant="danger" aria-busy={busy || undefined} onClick={() => void remove()}>
            {labels.confirmRemove}
          </Button>
        </>
      }
    />
  )
}

export function SavedViewDialogs({
  views,
  ...props
}: Omit<DialogProps, 'question'> & { views: ListView[] }) {
  const { question } = props.saving
  if (!question) return null
  if (question.kind === 'remove') return <RemoveDialog {...props} question={question} />

  return <NameDialog {...props} question={question} views={views} />
}
