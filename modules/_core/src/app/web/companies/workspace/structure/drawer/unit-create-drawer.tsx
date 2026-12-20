import { Text } from '@workampo/ui/content'
import { Field, Form, Input, UnitPicker } from '@workampo/ui/forms'
import { Controller } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { UNIT_KIND_MAX, UNIT_NAME_MAX } from '#domain/companies/units/unit-name'
import { RouteDrawer, useRouteDrawer } from '../../../../_shared/drawer/route-drawer'
import { SuggestInput } from '../../../../_shared/suggest/suggest-input'
import { placeName, placeOptions } from '../unit-tree'
import { useCreateUnitForm } from './use-create-unit-form'

const FORM_ID = 'create-unit'

// «Nueva unidad»: the drawer's param says where it opens (the unit it goes inside, the company's own for the
// page's «Nueva»); the person can change that place with the picker, which offers only where they manage.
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
  const first = options.find((option) => option.id === initialParent) ?? options[0]
  if (!first) return null

  return (
    <CreateForm
      slug={slug}
      units={units}
      options={options}
      firstParent={first.id}
      onCreated={close}
    />
  )
}

function CreateForm({
  slug,
  units,
  options,
  firstParent,
  onCreated,
}: {
  slug: string
  units: UnitList
  options: ReturnType<typeof placeOptions>
  firstParent: string
  onCreated: () => void
}) {
  const { t } = useTranslation('structure')
  const { form, submit, parentId, setParentId, isPending, dirty, fieldError } = useCreateUnitForm({
    slug,
    firstParent,
    onCreated,
  })

  return (
    <RouteDrawer
      param="new"
      type="form"
      title={t('create.title')}
      meta={
        <Text size="xs" tone="muted">
          {t('create.sub', { parent: placeName(units.items, parentId ?? null) })}
        </Text>
      }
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
              maxLength={UNIT_NAME_MAX}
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
                  suggestions={units.kinds}
                  maxLength={UNIT_KIND_MAX}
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
