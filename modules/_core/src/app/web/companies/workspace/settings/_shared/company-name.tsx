import { Avatar } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { useUpdateCompany } from '#app/use-cases/companies/settings/update-company/update-company.hook'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'
import { parsePersonText } from '#domain/_shared/person-text/person-text'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { SavedField } from '../../_shared/saved-field/saved-field'

const NAME_MAX = 80

// The name of the company, with the same rules as when it was created. More than the limit can be typed, so the field
// says why it is refused instead of cutting it.
export function CompanyName({ slug, name }: { slug: string; name: string }) {
  const { t } = useTranslation('settings')
  const update = useUpdateCompany(slug)

  const send = async (text: string, from: string | null) => {
    const parsed = parsePersonText(text, NAME_MAX)
    if (!parsed.ok) return { error: t(`name.${parsed.reason}`) }
    if (!nameSchema.safeParse(text).success) return { error: t('name.invalid') }
    await update.mutateAsync({
      change: { name: parsed.value },
      edited: { shown: (company) => company.name, from, mine: parsed.value },
    })

    return { value: parsed.value }
  }

  return (
    <CardRow>
      <Avatar kind="company" name={name} />
      <Stack grow>
        <SavedField
          slug={slug}
          send={send}
          saved={t('name.saved')}
          label={t('name.label')}
          help={t('name.help')}
          value={name}
          maxLength={NAME_MAX * 2}
          keepSpaces
          labels={{
            edit: t('name.edit'),
            hint: t('name.hint'),
            saved: t('name.done'),
            save: t('name.save'),
            discard: t('name.discard'),
          }}
        />
      </Stack>
    </CardRow>
  )
}
