import { Button } from '@workampo/ui/actions'
import type { UnitPickerOption } from '@workampo/ui/forms'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAskForCompany } from '#app/use-cases/companies/limit-requests/ask-for-company/ask-for-company.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { RouteDrawer } from '../../../../_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../../_shared/load-error'
import { DrawerAccess } from '../../../../_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { LimitNotice } from '../../../_shared/limit-notice/limit-notice/limit-notice'
import { useLimitGate } from '../../../_shared/limit-notice/limit-notice/limit-notice.gate.hook'
import { placeOptions } from '../../_shared/unit-tree/unit-tree'
import { InviteForm } from './invite-drawer.form'
import { InviteResult } from './invite-drawer.result'
import type { CreatedInvitation } from './invite-drawer.types'
import { useInviteForm } from './invite-drawer.use-invite-form'

const FORM_ID = 'invite-members'
const PARAM = 'panel'

// «Invitar miembros»: who may invite somewhere gets the form with the places where they can; anyone else who comes by a
// link, why not. When the company has as many people as it may, the notice goes instead of the form (#827), and
// more is asked for in it (#829).
export function InviteDrawer({
  slug,
  onCreated,
}: {
  slug: string
  onCreated: (invitations: CreatedInvitation[]) => void
}) {
  const { t } = useTranslation('team')
  const units = useUnits(slug)
  const company = useCompanyContext(slug).data?.name ?? ''
  const placesOf = (tree = units.data) =>
    placeOptions({ rows: tree?.items ?? [], companyNote: t('invite.company_note') })
  // Losing the last place with the form open does not take away what was written: the API says why it refuses.
  const [kept, setKept] = useState(units.data)
  if (units.data !== kept && placesOf().length > 0) setKept(units.data)
  const places = placesOf(kept)
  const [first] = places
  if (first)
    return <Inviting slug={slug} places={places} firstPlace={first.id} onCreated={onCreated} />

  return (
    <RouteDrawer param={PARAM} title={t('invite.title')}>
      {units.data && <DrawerAccess kind="forbidden" place={company} />}
      {!units.data && units.isError && (
        <LoadError
          title={t('record.units_error')}
          detail={t('page.load_error_detail')}
          error={units.error}
          onRetry={() => void units.refetch()}
        />
      )}
      {!units.data && !units.isError && <RecordSkeleton label={t('invite.loading')} />}
    </RouteDrawer>
  )
}

function Inviting({
  slug,
  places,
  firstPlace,
  onCreated,
}: {
  slug: string
  places: UnitPickerOption[]
  firstPlace: string
  onCreated: (invitations: CreatedInvitation[]) => void
}) {
  const { t } = useTranslation('team')
  const [created, setCreated] = useState<CreatedInvitation[] | null>(null)
  const form = useInviteForm({
    slug,
    firstPlace,
    onCreated: (invitations) => {
      setCreated(invitations)
      onCreated(invitations)
    },
  })
  const ask = useAskForCompany(slug, 'core.max-people')
  const step = useLimitGate(form.limit, form.people)

  if (created)
    return (
      <RouteDrawer
        param={PARAM}
        title={t('invite.title')}
        footer={
          <Button variant="primary" data-drawer-close>
            {t('invited.done')}
          </Button>
        }
      >
        <InviteResult slug={slug} invitations={created} />
      </RouteDrawer>
    )

  // The same drawer as the form's, so it does not open twice.
  if (step !== 'form')
    return (
      <RouteDrawer param={PARAM} title={t('invite.title')}>
        {step === 'full' ? (
          <LimitNotice
            of="people"
            limit={form.people}
            ask={ask}
            title={t('invite.full_title', { count: form.people?.used ?? 0 })}
            text={t('invite.full_text')}
          />
        ) : (
          <RecordSkeleton label={t('invite.loading')} />
        )}
      </RouteDrawer>
    )

  return (
    <RouteDrawer
      param={PARAM}
      type="form"
      title={t('invite.title')}
      dirty={form.isDirty}
      discardText={t('invite.discard')}
      saveBar={{
        form: FORM_ID,
        busy: form.isPending,
        disabled: form.count === 0 || form.excess !== null,
        labels: {
          save: t('invite.submit', { count: form.count }),
          saving: t('invite.submitting'),
        },
      }}
    >
      <InviteForm id={FORM_ID} slug={slug} form={form} places={places} />
    </RouteDrawer>
  )
}
