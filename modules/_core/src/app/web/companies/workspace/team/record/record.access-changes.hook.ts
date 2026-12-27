import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import {
  type AccessChange,
  useAccessChange,
} from '#app/use-cases/companies/members/change-access/change-access.hook'
import type { Member } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import type { SavedChange } from '../../_shared/saved-field/saved-field.hook'
import { unitPath } from '../_shared/unit-path/unit-path'
import type { AccessEditing } from './access-line/access-line'
import type { Access } from './access-notes/access-notes'
import type { GiveAccessChange } from './give-access/give-access'

// The refusals that say by themselves why.
const REASONS = [
  'companies:errors.forbidden',
  'companies:errors.last_access',
  'companies:errors.access_own',
  'companies:errors.access_owner',
  'companies:errors.role_not_held',
  'companies:errors.member_leaving',
  'api:errors.too_many_changes',
] as const

const firstWord = (text: string) => text.trim().split(/\s+/)[0] ?? text

// What changing the accesses of a person sends and says: each one is saved at once, and its toast names who and where.
export function useAccessChanges({ slug, member }: { slug: string; member: Member }) {
  const { t } = useTranslation(['team', 'companies', 'api'])
  const units = useUnits(slug).data?.items ?? []
  const { mutateAsync } = useAccessChange({ slug, userId: member.userId })
  const name = firstWord(member.name || member.email)
  const roleName = (roleKey: string) =>
    t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })
  const placeOf = (unit: Access['unit']) =>
    unit.isRoot ? t('record.the_company') : unitPath(units, unit)

  function failure(error: unknown) {
    if (error instanceof ApiError && error.status === 0) return t('access.offline')
    const key = errorKeyOf(error)
    if (key === 'companies:errors.not_found') return t('access.gone')
    const reason = REASONS.find((code) => code === key)

    return reason && t(reason)
  }

  const saving = (change: AccessChange, saved: string): SavedChange => ({
    send: () => mutateAsync(change),
    saved,
    failure,
  })

  const changes: AccessEditing & { give: GiveAccessChange } = {
    // Where they already have another role it is that access that changes, and its toast says so.
    give({ unit, roleKey }, idempotencyKey) {
      const isHeld = member.roles.some((held) => held.unit.id === unit.id)

      return saving(
        { kind: 'give', unitId: unit.id, roleKey, idempotencyKey },
        t(isHeld ? 'access.changed' : 'access.given', {
          name,
          role: roleName(roleKey),
          place: placeOf(unit),
        }),
      )
    },
    setRole: ({ unit }, roleKey) =>
      saving(
        { kind: 'change', unitId: unit.id, roleKey },
        t('access.changed', { name, role: roleName(roleKey), place: placeOf(unit) }),
      ),
    remove: ({ unit }) =>
      saving({ kind: 'remove', unitId: unit.id }, t('access.removed', { place: placeOf(unit) })),
    onlyOne: member.hasOneAccess ? t('access.only_one') : undefined,
  }

  return changes
}
