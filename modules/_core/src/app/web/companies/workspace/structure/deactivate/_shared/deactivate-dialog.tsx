import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { AlertDialog } from '@workampo/ui/overlays'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useDeactivatePreview } from '#app/use-cases/companies/units/deactivate-unit/deactivate-unit.deactivate-preview.hook'
import { useDeactivateUnit } from '#app/use-cases/companies/units/deactivate-unit/deactivate-unit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { pageTitle } from '../../../../../_shared/page-title-focus/page-title-focus'
import { useToast } from '../../../../../_shared/toast/toast'
import { isStale } from '../../stale-preview/stale-preview'

// «¿Desactivar X?»: says before confirming how many units stop giving access (the unit and the active ones inside
// it) and who loses the access they only had there. It cannot be confirmed until the counts are in, so nobody
// deactivates blind, and when they changed since (someone put a unit inside), nothing turns off: the dialog says
// so with the new counts, to confirm again. Nothing is deleted: the unit comes back with «Reactivar».
export function DeactivateDialog({
  slug,
  units,
  id,
  onClose,
  onDone,
}: {
  slug: string
  units: UnitList
  id: string
  onClose: () => void
  // The page says it once the dialog is gone: a toast raised inside a modal that closes at once is lost with it.
  onDone: (text: string) => void
}) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const deactivate = useDeactivateUnit(slug)
  const preview = useDeactivatePreview({ slug, id })
  const [stale, setStale] = useState(false)
  const unit = units.items.find((row) => row.id === id)
  if (!unit) return null

  const name = unit.name
  const counts = preview.data
  // Only the counts the dialog shows are confirmed: never while new ones are on their way, nor when asking for
  // them again failed and the ones shown are those the server refused.
  const ready = counts !== undefined && preview.isSuccess && !preview.isFetching
  const inside = counts ? counts.units - 1 : 0
  const description = counts
    ? [
        inside > 0 ? t('off.units', { name, count: inside }) : t('off.unit_alone', { name }),
        counts.people > 0 ? t('off.people', { count: counts.people }) : '',
        t('off.kept'),
      ]
        .filter(Boolean)
        .join(' ')
    : t('off.loading')
  const confirm = () => {
    if (!ready || deactivate.isPending) return
    deactivate.mutate(
      { id, previewMark: counts.previewMark },
      {
        onSuccess: () => onDone(t('off.done', { name })),
        onError: (error) => {
          if (isStale(error)) {
            setStale(true)
            void preview.refetch()
          } else toast({ tone: 'error', text: te(errorKeyOf(error)) })
        },
      },
    )
  }

  // While the request is out the dialog stays: the toast and the record's closing belong to its answer, which a
  // dialog that is gone would never receive.
  const close = () => {
    if (!deactivate.isPending) onClose()
  }

  return (
    <AlertDialog
      open
      title={t('off.title', { name })}
      description={description}
      onCancel={close}
      returnFocus={pageTitle}
      notice={
        stale && !preview.isError ? (
          <Banner variant="info">{t('page.preview_stale')}</Banner>
        ) : (
          preview.isError && (
            <Banner
              variant="negative"
              action={
                <Button variant="secondary" size="small" onClick={() => void preview.refetch()}>
                  {t('page.retry')}
                </Button>
              }
            >
              {t('off.preview_error')}
            </Banner>
          )
        )
      }
      actions={
        <>
          <Button variant="secondary" onClick={close}>
            {t('off.cancel')}
          </Button>
          <Button
            variant="danger"
            disabled={!ready}
            aria-busy={deactivate.isPending || undefined}
            onClick={confirm}
          >
            {t('off.submit')}
          </Button>
        </>
      }
    />
  )
}
