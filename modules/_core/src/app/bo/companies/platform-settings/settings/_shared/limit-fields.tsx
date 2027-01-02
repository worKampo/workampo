import { ChoiceCards, Field, Input } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings-list'
import { coreLimits } from '#module'
import { ReasonField } from './reason-field'
import { type SettingDraft, valueIn } from './setting-draft'
import { useSettingNames } from './setting-names.hook'

// The fields of a limit: a figure or none, and why. `help` goes under the figure.
export function LimitFields({
  settingKey,
  draft,
  help,
  onChange,
}: {
  settingKey: PlatformSettingKey
  draft: SettingDraft
  help: string | undefined
  onChange: (draft: SettingDraft) => void
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, figure } = useSettingNames()
  const { min, max } = coreLimits[settingKey]
  const wrong = draft.figure.trim() !== '' && valueIn(settingKey, draft) === undefined

  return (
    <>
      <ChoiceCards
        label={t('platform_settings.form.limit')}
        value={draft.mode}
        options={[
          { value: 'figure', label: t('platform_settings.form.a_figure') },
          { value: 'none', label: t('platform_settings.no_limit') },
        ]}
        onValueChange={(mode) => onChange({ ...draft, mode: mode === 'none' ? 'none' : 'figure' })}
      />
      {draft.mode === 'figure' && (
        <Field
          label={nameOf(settingKey)}
          help={help}
          error={
            wrong &&
            t('platform_settings.form.out_of_range', { min: figure(min), max: figure(max) })
          }
        >
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              autoComplete="off"
              required
              maxLength={6}
              value={draft.figure}
              onChange={(event) => onChange({ ...draft, figure: event.target.value })}
            />
          )}
        </Field>
      )}
      <ReasonField value={draft.reason} onChange={(reason) => onChange({ ...draft, reason })} />
    </>
  )
}
