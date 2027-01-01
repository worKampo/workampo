import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useUndoChange } from '#app/use-cases/companies/history/undo-change/undo-change.hook'
import { useToast } from '../../../_shared/toast/toast'

// Refusals a second try would get again: the datum changed later, or what was there no longer fits.
const FINAL = [
  'companies:errors.change_superseded',
  'companies:errors.change_not_undoable',
  'companies:errors.unit_name_taken',
  'companies:errors.unit_kind_misplaced',
  'companies:errors.last_access',
  'companies:errors.invitation_last_access',
  'companies:errors.access_own',
  'companies:errors.access_owner',
  'companies:errors.role_not_held',
  'companies:errors.member_leaving',
  'api:errors.too_many_changes',
] as const

// `onUndo` gets each attempt as it starts, that of «Reintentar» too; `onUndone` runs once what is on screen is up to date.
type UndoWatch = {
  onUndo?: ((undo: Promise<void>) => void) | undefined
  onUndone?: (() => void) | undefined
}

// «Deshacer», the same from the toast of a save and from the history: it acts at once and a toast says how it went. It
// goes on with its screen closed.
export function useUndo(slug: string) {
  const { t } = useTranslation(['common', 'companies', 'api'])
  const { mutateAsync } = useUndoChange(slug)
  const toast = useToast()

  return useCallback(
    function undo(id: string, watch: UndoWatch = {}): Promise<void> {
      const attempt = async () => {
        try {
          await mutateAsync(id)
        } catch (error) {
          const key = errorKeyOf(error)
          const final = FINAL.find((code) => code === key)
          // The app already says so for every action (`ForbiddenActionWatch`).
          if (key === 'companies:errors.forbidden') return
          toast({
            tone: 'error',
            text: final ? t(final) : t('undo.failed'),
            ...(!final && {
              action: { label: t('undo.retry'), onAction: () => void undo(id, watch) },
            }),
          })
          return
        }
        toast({ tone: 'success', text: t('undo.done') })
        watch.onUndone?.()
      }
      const undoing = attempt()
      watch.onUndo?.(undoing)

      return undoing
    },
    [mutateAsync, toast, t],
  )
}
