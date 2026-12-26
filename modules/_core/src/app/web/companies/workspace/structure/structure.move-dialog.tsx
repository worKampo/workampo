import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { Field, UnitPicker } from '@workampo/ui/forms'
import { PlainDialog } from '@workampo/ui/overlays'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useMovePreview } from '#app/use-cases/companies/units/move-unit/_shared/move-preview.hook'
import { useMoveUnit } from '#app/use-cases/companies/units/move-unit/move-unit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { Stack } from '../../../_shared/layout/_shared/stack'
import { useToast } from '../../../_shared/toast/toast'
import { branchOf, placeButton, placeName, placeOptions } from '../_shared/unit-tree/unit-tree'
import { isStale } from './stale-preview/stale-preview'

type Person = { name: string | null; email: string }

const names = (people: Person[]) => people.map((person) => person.name ?? person.email).join(', ')

// «Mover X»: choose the new place and read what it changes about who reaches the unit before confirming.
// The choices leave out the unit and what it holds (it cannot go inside itself), and what is off. When the tree
// changed since the preview, so that it would say something else, nothing moves: the dialog says so and shows
// the new preview, and the person confirms again.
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
  const [stale, setStale] = useState(false)
  const same = parentId === undefined || parentId === unit?.parentId
  const preview = useMovePreview({ slug, id, parentId: same ? null : (parentId ?? null) })
  // Only what the dialog shows is confirmed: never while a new preview is on its way.
  const ready = !same && preview.isSuccess && !preview.isFetching
  if (!unit) return null

  const options = placeOptions({
    rows: units.items,
    exclude: branchOf(units.items, id),
    companyNote: t('create.company_note'),
  })
  const from = placeName(units.items, unit.parentId)
  const root = units.items.find((row) => row.id === unit.parentId)?.isRoot
  const choose = (place: string) => {
    setStale(false)
    setParentId(place)
  }
  const confirm = () => {
    if (!ready || !parentId || !preview.data || move.isPending) return
    move.mutate(
      { id, parentId, previewMark: preview.data.previewMark },
      {
        onSuccess: () =>
          onMoved(t('move.moved', { name: unit.name, place: placeName(units.items, parentId) })),
        onError: (error) => {
          if (isStale(error)) {
            setStale(true)
            void preview.refetch()
          } else toast({ tone: 'error', text: te(errorKeyOf(error)) })
        },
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
          <Button disabled={!ready} aria-busy={move.isPending || undefined} onClick={confirm}>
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
            onChange={choose}
            buttonLabel={placeButton((name) => t('create.company_place', { name }))}
            labels={{
              search: t('create.picker_search'),
              noMatch: t('create.picker_none'),
              fold: (name) => t('create.fold', { name }),
              unfold: (name) => t('create.unfold', { name }),
            }}
          />
        )}
      </Field>
      {stale && <Banner variant="info">{t('page.preview_stale')}</Banner>}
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
