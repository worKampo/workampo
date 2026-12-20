import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { Field, UnitPicker } from '@workampo/ui/forms'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key'
import { useMovePreview } from '#app/use-cases/companies/units/move-unit/move-preview.hook'
import { useMoveUnit } from '#app/use-cases/companies/units/move-unit/move-unit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { PlainDialog } from '../../../../_shared/dialog/plain-dialog'
import { Stack } from '../../../../_shared/layout/stack'
import { useToast } from '../../../../_shared/toast/toast'
import { branchOf, placeName, placeOptions } from '../unit-tree'

type Person = { name: string | null; email: string }

const names = (people: Person[]) => people.map((person) => person.name ?? person.email).join(', ')

// «Mover X»: choose the new place and read what it changes about who reaches the unit before confirming.
// The choices leave out the unit and what it holds (it cannot go inside itself), and what is off.
export function MoveDialog({
  slug,
  units,
  id,
  onClose,
  onMoved,
}: {
  slug: string
  units: UnitList
  id: string
  onClose: () => void
  // The page says it once the dialog is gone: a toast raised inside a modal that closes at once is lost with it.
  onMoved: (text: string) => void
}) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const move = useMoveUnit(slug)
  const unit = units.items.find((row) => row.id === id)
  const [parentId, setParentId] = useState(unit?.parentId ?? undefined)
  const same = parentId === undefined || parentId === unit?.parentId
  const preview = useMovePreview({ slug, id, parentId: same ? null : (parentId ?? null) })
  if (!unit) return null

  const options = placeOptions({
    rows: units.items,
    exclude: branchOf(units.items, id),
    companyNote: t('create.company_note'),
  })
  const from = placeName(units.items, unit.parentId)
  const root = units.items.find((row) => row.id === unit.parentId)?.isRoot
  const confirm = () => {
    if (same || !parentId || !preview.isSuccess) return
    move.mutate(
      { id, parentId },
      {
        onSuccess: () =>
          onMoved(t('move.moved', { name: unit.name, place: placeName(units.items, parentId) })),
        onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
      },
    )
  }

  return (
    <PlainDialog
      title={t('move.title', { name: unit.name })}
      onCancel={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('move.cancel')}
          </Button>
          <Button
            disabled={same || !preview.isSuccess}
            aria-busy={move.isPending || undefined}
            onClick={confirm}
          >
            {t('move.submit')}
          </Button>
        </>
      }
    >
      <Field label={t('move.place')} help={t('move.place_help')}>
        {(control) => (
          <UnitPicker
            {...control}
            options={options}
            value={parentId}
            unfolded={unit.parentId ? [unit.parentId] : []}
            onChange={setParentId}
            labels={{
              search: t('create.picker_search'),
              noMatch: t('create.picker_none'),
              fold: (name) => t('create.fold', { name }),
              unfold: (name) => t('create.unfold', { name }),
            }}
          />
        )}
      </Field>
      <Banner variant="info">
        <Stack gap="xs">
          <span>
            {root ? t('move.text_company') : t('move.text', { name: unit.name, place: from })}
          </span>
          {preview.data && preview.data.loses.length > 0 && (
            <span>{t('move.loses', { names: names(preview.data.loses) })}</span>
          )}
          {preview.data && preview.data.gains.length > 0 && (
            <span>{t('move.gains', { names: names(preview.data.gains) })}</span>
          )}
        </Stack>
      </Banner>
      {!same && preview.isError && (
        <Banner
          variant="negative"
          action={
            <Button variant="secondary" size="small" onClick={() => void preview.refetch()}>
              {t('page.retry')}
            </Button>
          }
        >
          {t('move.preview_error')}
        </Banner>
      )}
    </PlainDialog>
  )
}
