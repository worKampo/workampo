import { Button } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { ChoiceCards, Field, Form, Select } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import type { SettingScope } from '#domain/_shared/platform-setting/platform-setting'
import {
  type PlatformSettingKey,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings'
import { RouteDrawer } from '../../../../../web/_shared/drawer/route-drawer/route-drawer'
import { LimitFields } from '../../../../_shared/limits/_shared/limit-fields'
import { useSettingNames } from '../../../../_shared/limits/_shared/setting-names.hook'
import { CompanyField } from './_shared/company-field'
import { PersonField } from './_shared/person-field'
import { useCreateForm } from './create-form.hook'

const FORM_ID = 'create-exception'

// «Nueva excepción»: of what, for whom, how much and why. It only offers whom that setting may have one for, and who
// already has one is taken to it.
export function CreateDrawer({
  onCreated,
  onSee,
}: {
  onCreated: () => void
  onSee: (id: string) => void
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, doesOf, whoOf, inline } = useSettingNames()
  const form = useCreateForm(onCreated)
  const { key, scope, scopes, company, person, draft, existing, general } = form
  const labels: Record<SettingScope, string> = {
    company: t('platform_settings.create.for_company'),
    person: t('platform_settings.audiences.person'),
    member: t('platform_settings.audiences.member'),
  }
  const generalIs =
    general === undefined ? '' : t('platform_settings.form.general_is', { value: inline(general) })

  return (
    <RouteDrawer
      param="new"
      type="form"
      title={t('platform_settings.create.open')}
      dirty={form.dirty}
      discardText={t('platform_settings.create.discard')}
      saveBar={{
        form: FORM_ID,
        busy: form.isPending,
        disabled: !form.ready,
        labels: {
          save: t('platform_settings.create.save'),
          saving: t('platform_settings.create.saving'),
        },
      }}
    >
      <Form id={FORM_ID} onSubmit={form.submit}>
        <Field
          label={t('platform_settings.list.setting')}
          help={[doesOf(key), generalIs].filter(Boolean).join(' ')}
        >
          {(control) => (
            <Select
              {...control}
              value={key}
              onChange={(event) => form.pickKey(event.target.value as PlatformSettingKey)}
            >
              {SETTING_KEYS.map((one) => (
                <option key={one} value={one}>
                  {nameOf(one)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {scopes.length > 1 && (
          <ChoiceCards
            label={t('platform_settings.list.for')}
            value={scope}
            options={scopes.map((value) => ({ value, label: labels[value] }))}
            onValueChange={(value) => form.pickScope(value as SettingScope)}
          />
        )}
        {scope !== 'person' && <CompanyField picked={company} onPick={form.pickCompany} />}
        {scope !== 'company' && (
          // Another company has other people: what was written of one says nothing of the next.
          <PersonField
            key={`${key} ${company?.id ?? scope}`}
            companyId={scope === 'member' ? (company?.id ?? null) : undefined}
            picked={person}
            onPick={form.pickPerson}
          />
        )}
        {existing ? (
          <Banner
            variant="warning"
            role="status"
            action={
              <Button variant="secondary" size="small" onClick={() => onSee(existing.id)}>
                {t('platform_settings.create.see')}
              </Button>
            }
          >
            {t('platform_settings.create.exists', {
              who: whoOf(existing),
              value: inline(existing.value),
            })}
          </Banner>
        ) : (
          <LimitFields
            settingKey={key}
            draft={draft}
            help={t('platform_settings.create.figure_help')}
            onChange={form.setDraft}
          />
        )}
      </Form>
    </RouteDrawer>
  )
}
