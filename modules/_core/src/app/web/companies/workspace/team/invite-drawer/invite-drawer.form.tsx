import { Banner } from '@workampo/ui/feedback'
import { ChoiceCards, Field, Form, UnitPicker, type UnitPickerOption } from '@workampo/ui/forms'
import { Trans, useTranslation } from 'react-i18next'
import {
  INVITATION_ROLES,
  type InvitationRole,
} from '#domain/companies/invitations/invitation-access/invitation-access'
import { RoleInfo } from '../../_shared/role-info/role-info'
import { placeButton } from '../../_shared/unit-tree/unit-tree'
import { InviteEmails } from './invite-drawer.emails'
import type { useInviteForm } from './invite-drawer.use-invite-form'

// Who, with which role and where. `places` is only where the reader may invite.
export function InviteForm({
  id,
  slug,
  form,
  places,
}: {
  id: string
  slug: string
  form: ReturnType<typeof useInviteForm>
  places: UnitPickerOption[]
}) {
  const { t } = useTranslation(['team', 'companies'])
  const place = places.find((option) => option.id === form.unitId)

  return (
    <Form
      id={id}
      onSubmit={(event) => {
        event.preventDefault()

        return form.submit()
      }}
    >
      <Banner variant="info" icon="mail">
        {t('invite.no_emails')}
      </Banner>
      <InviteEmails form={form} />
      <ChoiceCards
        label={t('invite.role')}
        value={form.roleKey}
        onValueChange={(role) => form.setRoleKey(role as InvitationRole)}
        options={INVITATION_ROLES.map((role) => ({
          value: role,
          label: t(`companies:shell.roles.${role}`),
          description: t(`invite.role_${role}`),
          aside: <RoleInfo slug={slug} roleKey={role} />,
        }))}
      />
      <Field
        label={t('invite.where')}
        help={
          place?.note === undefined ? (
            <Trans
              t={t}
              i18nKey="invite.where_unit"
              values={{ unit: place?.name ?? '' }}
              components={{ name: <bdi /> }}
            />
          ) : (
            t('invite.where_company')
          )
        }
      >
        {(control) => (
          <UnitPicker
            {...control}
            options={places}
            value={form.unitId}
            onChange={form.setUnitId}
            buttonLabel={placeButton((name) => t('invite.company_place', { name }))}
            labels={{
              search: t('invite.search_unit'),
              noMatch: t('invite.no_unit'),
              fold: (name) => t('invite.fold', { name }),
              unfold: (name) => t('invite.unfold', { name }),
            }}
          />
        )}
      </Field>
    </Form>
  )
}
