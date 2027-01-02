import { Text } from '@workampo/ui/content'
import { Field, Form, Input, SuggestInput, UnitPicker } from '@workampo/ui/forms'
import { useRef } from 'react'
import { Controller } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useAskForCompany } from '#app/use-cases/companies/limit-requests/ask-for-company/ask-for-company.hook'
import { useUnitLimit } from '#app/use-cases/companies/units/read-unit-limit/read-unit-limit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import {
  RouteDrawer,
  useRouteDrawer,
} from '../../../../../_shared/drawer/route-drawer/route-drawer'
import { RecordSkeleton } from '../../../../../_shared/record/_shared/record-skeleton'
import { LimitNotice } from '../../../../_shared/limit-notice/limit-notice/limit-notice'
import { useLimitGate } from '../../../../_shared/limit-notice/limit-notice/limit-notice.gate.hook'
import { placeButton, placeName, placeOptions } from '../../../_shared/unit-tree/unit-tree'
import { useKindField } from '../../_shared/use-kind-field/use-kind-field'
import { KIND_INPUT_MAX, NAME_INPUT_MAX } from './unit-create-drawer.input-limits'
import { useCreateUnitForm } from './unit-create-drawer.use-create-unit-form'

const FORM_ID = 'create-unit'

// «Nueva unidad»: the drawer's param says where it opens (the unit it goes inside, the company's own for the
// page's «Nueva»); the person can change that place with the picker, which offers only where they manage.
// When the company has as many places as it may, the notice goes instead of the form (#827), and more is
// asked for in it (#829).
export function UnitCreateDrawer({
  slug,
  units,
  initialParent,
}: {
  slug: string
  units: UnitList
  initialParent: string
}) {
  const { t } = useTranslation('structure')
  const { close } = useRouteDrawer('new')
  const options = placeOptions({ rows: units.items, companyNote: t('create.company_note') })
  // Where the person could create is remembered: if they lose the last place (a 403 refreshes the list), the form
  // stays with what they typed, read-only, instead of vanishing with it.
  const kept = useRef<{ options: typeof options; firstParent: string } | null>(null)
  const first = options.find((option) => option.id === initialParent) ?? options[0]
  if (first && !kept.current) kept.current = { options, firstParent: first.id }
  const shown = first
    ? { options, firstParent: kept.current?.firstParent ?? first.id }
    : kept.current
  if (!shown) return null

  return (
    <CreateForm
      slug={slug}
      units={units}
      options={shown.options}
      firstParent={shown.firstParent}
      locked={!first}
      onCreated={close}
    />
  )
}

function CreateForm({
  slug,
  units,
  options,
  firstParent,
  locked,
  onCreated,
}: {
  slug: string
  units: UnitList
  options: ReturnType<typeof placeOptions>
  firstParent: string
  locked: boolean
  onCreated: () => void
}) {
  const { t } = useTranslation('structure')
  const { form, submit, parentId, setParentId, isPending, dirty, fieldError } = useCreateUnitForm({
    slug,
    units,
    firstParent,
    locked,
    onCreated,
  })
  const { suggestionsIn } = useKindField(units)
  const limit = useUnitLimit(slug)
  const ask = useAskForCompany(slug, 'core.max-places')
  const step = useLimitGate(limit, limit.data)
  const where = (
    <Text size="xs" tone="muted">
      {t('create.sub', { parent: placeName(units.items, parentId ?? null) })}
    </Text>
  )

  // The same drawer as the form's, so it does not open twice.
  if (step !== 'form')
    return (
      <RouteDrawer param="new" title={t('create.title')} meta={where}>
        {step === 'full' ? (
          <LimitNotice
            of="places"
            limit={limit.data}
            ask={ask}
            title={t('create.full_title', { count: limit.data?.used ?? 0 })}
            text={t('create.full_text')}
          />
        ) : (
          <RecordSkeleton label={t('create.loading')} />
        )}
      </RouteDrawer>
    )

  return (
    <RouteDrawer
      param="new"
      type="form"
      readOnly={locked}
      title={t('create.title')}
      meta={where}
      dirty={dirty}
      saveBar={{
        form: FORM_ID,
        busy: isPending,
        labels: { save: t('create.submit'), saving: t('create.submitting') },
      }}
    >
      <Form id={FORM_ID} onSubmit={submit}>
        <Field label={t('create.name')} error={fieldError('name')}>
          {(control) => (
            <Input
              {...control}
              maxLength={NAME_INPUT_MAX}
              readOnly={locked}
              dir="auto"
              autoComplete="off"
              {...form.register('name')}
            />
          )}
        </Field>
        <Field label={t('create.kind')} help={t('record.kind_help')} error={fieldError('kind')}>
          {(control) => (
            <Controller
              control={form.control}
              name="kind"
              render={({ field }) => (
                <SuggestInput
                  control={control}
                  value={field.value}
                  suggestions={suggestionsIn(parentId)}
                  maxLength={KIND_INPUT_MAX}
                  readOnly={locked}
                  onChange={field.onChange}
                />
              )}
            />
          )}
        </Field>
        <Field label={t('create.inside')}>
          {(control) => (
            <UnitPicker
              {...control}
              options={options}
              value={parentId}
              onChange={setParentId}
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
      </Form>
    </RouteDrawer>
  )
}
