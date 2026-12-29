import { Button } from '@workampo/ui/actions'
import { Field, Form, FormActions, Select, UnitPicker } from '@workampo/ui/forms'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import {
  INVITATION_ROLES,
  type InvitationRole,
} from '#domain/companies/invitations/invitation-access/invitation-access'
import { RecordBlock } from '../../../../../_shared/record/record-section/record-section.block'
import { RoleInfo } from '../../../_shared/role-info/role-info'
import { type SavedChange, useSavedDatum } from '../../../_shared/saved-field/saved-field.hook'
import { placeButton, placeOptions } from '../../../_shared/unit-tree/unit-tree'
import type { Access } from '../access-notes/access-notes'
import type { Giving } from './give-access.hook'
import { type Standing, standingOf } from './give-access.standing'
import { StandingText } from './give-access.standing-text'

const FIRST_ROLE: InvitationRole = 'member'

export type GiveAccessChange = (access: Access, idempotencyKey: string) => SavedChange

// «Dar acceso»: a role in one of the units where the reader manages people. It says before saving what it would do to the
// accesses there are, and closes once it is given; refused or offline, it stays with what was chosen.
export function GiveAccess({
  slug,
  units,
  accesses,
  giving: { draft, choose, close, fieldRef },
  give,
  onGiven,
}: {
  slug: string
  units: UnitRow[]
  accesses: Access[]
  giving: Giving
  give: GiveAccessChange
  onGiven: () => void
}) {
  const { t } = useTranslation(['team', 'companies'])
  const save = useSavedDatum(slug)
  // As it was when sent: the accesses are read again before it ends, and what is being given would look repeated.
  const [sent, setSent] = useState<Standing | null>(null)
  // One key per attempt: the same access asked for again after a lost answer is given once.
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const places = placeOptions({ rows: units, companyNote: t('invite.company_note') })
  const [first] = places
  const roleKey = draft.roleKey ?? FIRST_ROLE
  const unitId = draft.unitId ?? first?.id
  const unit = units.find(({ id }) => id === unitId)
  if (!first || !unit) return null
  const access: Access = { roleKey, unit }
  const standing = sent ?? standingOf(units, { access, all: accesses })
  const isRepeated = standing.kind === 'repeated'

  async function submit() {
    if (sent || isRepeated) return
    const signature = `${roleKey} ${access.unit.id}`
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() }
    setSent(standing)
    const { status } = await save(give(access, attempt.current.key))
    setSent(null)
    if (status !== 'saved') return
    onGiven()
    close()
  }

  return (
    <RecordBlock label={t('access.give')}>
      <Form
        onSubmit={(event) => {
          event.preventDefault()

          return submit()
        }}
      >
        <Field
          label={t('invite.role')}
          help={t(`access.role_${roleKey}`)}
          beside={<RoleInfo slug={slug} roleKey={roleKey} />}
        >
          {(control) => (
            <Select
              {...control}
              ref={fieldRef}
              value={roleKey}
              onChange={({ target }) => {
                if (sent) return
                const role = INVITATION_ROLES.find((key) => key === target.value)
                choose({ roleKey: role === FIRST_ROLE ? undefined : role })
              }}
            >
              {INVITATION_ROLES.map((role) => (
                <option key={role} value={role}>
                  {t(`companies:shell.roles.${role}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label={t('invite.where')}
          error={isRepeated && t('access.repeated')}
          help={<StandingText standing={standing} access={access} units={units} />}
        >
          {(control) => (
            <UnitPicker
              {...control}
              options={places}
              value={unit.id}
              onChange={(id) => {
                if (!sent) choose({ unitId: id === first.id ? undefined : id })
              }}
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
        <FormActions>
          <Button variant="secondary" size="small" onClick={close}>
            {t('access.cancel')}
          </Button>
          <Button type="submit" size="small" aria-busy={sent !== null || undefined}>
            {t('access.save')}
          </Button>
        </FormActions>
      </Form>
    </RecordBlock>
  )
}
