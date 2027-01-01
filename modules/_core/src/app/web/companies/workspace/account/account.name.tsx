import { Avatar } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { useUpdateMe } from '#app/use-cases/access/session/update-me/update-me.hook'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'
import { parsePersonText } from '#domain/_shared/person-text/person-text'
import { CardRow } from '../../../_shared/layout/_shared/card-row'
import { Stack } from '../../../_shared/layout/_shared/stack'
import { SavedField } from '../_shared/saved-field/saved-field'

const NAME_MAX = 80

// The person's name, with the same rules as when they give it to accept an invitation. More than the limit can be
// typed, so the field says why it is refused instead of cutting it. The answer becomes me, and with it the user menu.
export function AccountName({ me }: { me: { name?: string | null; email: string } }) {
  const { t } = useTranslation(['account', 'companies'])
  const update = useUpdateMe()

  const send = async (text: string) => {
    const parsed = parsePersonText(text, NAME_MAX)
    if (!parsed.ok)
      return {
        error:
          parsed.reason === 'required'
            ? t('companies:errors.user_name_required')
            : t('name.too_long'),
      }
    if (!nameSchema.safeParse(text).success) return { error: t('name.invalid') }
    await update.mutateAsync({ name: parsed.value })

    return { value: parsed.value }
  }

  return (
    <CardRow>
      <Avatar kind="person" name={me.name || me.email} />
      <Stack grow>
        <SavedField
          send={send}
          saved={t('name.saved')}
          label={t('name.label')}
          help={t('name.help')}
          placeholder={t('name.placeholder')}
          value={me.name ?? ''}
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
