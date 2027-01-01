import type { AutoFieldResult } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import { EditConflict } from '#app/use-cases/_shared/edit-version/edit-version'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { AuditUndo } from '#domain/_shared/audit-event/audit-event'
import { coreAuditEvents } from '#module'
import { useToast } from '../../../../_shared/toast/toast'
import { useUndo } from '../undo.hook'

// What a save answers: the entries it left in the history and, when it is kept written another way, the value. An API
// older than this web (a rollback) answers no `changes`: it is saved all the same, with no «Deshacer».
export type SavedDatum = {
  changes?: { id: string; action: string }[]
  value?: string
  // What else its toast says, known once it is saved.
  note?: string | undefined
}

type ErrorKey = ReturnType<typeof errorKeyOf>

export type SavedChange = {
  // `error` when the value is refused before it is sent.
  send: () => Promise<SavedDatum | { error: string }>
  saved: string
  refusals?: readonly ErrorKey[] | undefined
  failure?: ((error: unknown) => string | undefined) | undefined
  // Its failure offers «Reintentar», which does this.
  retry?: (() => void) | undefined
  // A value picked and not written: the control shows the other person's at once, and its notice says so.
  picked?: boolean
  // «Deshacer» was pressed: what ends with it.
  onUndo?: (undo: Promise<void>) => void
  onUndone?: () => void
}

// The one way a datum that saves by itself is saved: it sends it, says how it went and, when the change it left can be
// undone (module.ts), offers «Deshacer». `refusals` are the API's answers about the value: they stay in the field.
// `failure` is what the toast says of another error, where the general text does not say it well. Someone else's change of
// the same datum (`EditConflict`) is no failure: the control says it, with no toast. What is of the person and not of a company has no `slug`: it leaves no history, so
// there is nothing to undo.
export function useSavedDatum(slug?: string) {
  const { t } = useTranslation(['common', 'companies', 'access', 'api'])
  const undo = useUndo(slug ?? '')
  const toast = useToast()

  return async ({
    send,
    saved,
    refusals = [],
    failure,
    retry,
    picked = false,
    onUndo,
    onUndone,
  }: SavedChange): Promise<AutoFieldResult> => {
    try {
      const answer = await send()
      if ('error' in answer) return { status: 'invalid', error: answer.error }
      const undoable = slug && answer.changes?.find(({ action }) => isUndoable(action))
      toast({
        tone: 'success',
        text: answer.note ? `${saved}. ${answer.note}` : saved,
        ...(undoable && {
          action: {
            label: t('undo.action'),
            onAction: () => {
              const undoing = undo(undoable.id, onUndone)
              onUndo?.(undoing)
            },
          },
        }),
      })

      return {
        status: 'saved',
        ...(answer.value !== undefined && { value: answer.value }),
      }
    } catch (error) {
      if (error instanceof EditConflict) {
        const { theirs } = error
        const notice = picked ? t('save.conflict_picked') : t('save.conflict', { theirs })

        return { status: 'conflict', theirs, notice }
      }
      const key = errorKeyOf(error)
      if (refusals.includes(key)) return { status: 'invalid', error: t(key) }
      const general = key === 'api:errors.too_many_changes' ? t(key) : t('save.failed')
      toast({
        tone: 'error',
        text: failure?.(error) ?? general,
        ...(retry && { action: { label: t('language.retry'), onAction: retry } }),
      })

      return { status: 'failed' }
    }
  }
}

// One of a module this version of the web does not know yet offers nothing.
function isUndoable(action: string): boolean {
  const events: Record<string, { undo: AuditUndo }> = coreAuditEvents

  return Object.hasOwn(events, action) && events[action]?.undo.from !== 'nowhere'
}
