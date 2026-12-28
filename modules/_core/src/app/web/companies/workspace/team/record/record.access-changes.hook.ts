import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type {
  AccessChange,
  AccessChanged,
} from '#app/use-cases/companies/members/change-access/change-access.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import type { SavedChange } from '../../_shared/saved-field/saved-field.hook'
import { unitPath } from '../_shared/unit-path/unit-path'
import type { AccessEditing } from './access-line/access-line.types'
import type { Access } from './access-notes/access-notes'
import type { GiveAccessChange } from './give-access/give-access'

// What the list under the record does as an access changes. `done` says whether the row still answers to the list.
export type RowChange = {
  done: (accesses: Access[]) => boolean
  undone: () => void
}

// Whose accesses they are: a person, or an invitation that gives them. `onlyOne`: why the one it has is not removed.
export type AccessHolder = { name: string; accesses: Access[]; onlyOne: string | undefined }

// The refusals that say by themselves why.
const REASONS = [
  'companies:errors.forbidden',
  'companies:errors.last_access',
  'companies:errors.invitation_last_access',
  'companies:errors.access_own',
  'companies:errors.access_owner',
  'companies:errors.role_not_held',
  'companies:errors.member_leaving',
  'api:errors.too_many_changes',
] as const

// What changing the accesses of a person or an invitation sends and says: each one is saved at once, and its toast names
// who and where. `refusalText`: what only this holder says of a refusal.
export function useAccessChanges({
  slug,
  holder: { name, accesses, onlyOne },
  send,
  startChange,
  refusalText,
}: {
  slug: string
  holder: AccessHolder
  send: (change: AccessChange) => Promise<AccessChanged>
  startChange: () => RowChange
  refusalText?: (key: ReturnType<typeof errorKeyOf>) => string | undefined
}) {
  const { t } = useTranslation(['team', 'companies', 'api'])
  const units = useUnits(slug).data?.items ?? []
  const roleName = (roleKey: string) =>
    t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })
  const placeOf = (unit: Access['unit']) =>
    unit.isRoot ? t('record.the_company') : unitPath(units, unit)

  function failure(error: unknown) {
    if (error instanceof ApiError && error.status === 0) return t('access.offline')
    const key = errorKeyOf(error)
    const own = refusalText?.(key)
    if (own !== undefined) return own
    if (key === 'companies:errors.not_found') return t('access.gone')
    const reason = REASONS.find((code) => code === key)

    return reason && t(reason)
  }

  // `after`: the accesses it leaves them with.
  function saving(change: AccessChange, { saved, after }: { saved: string; after: Access[] }) {
    let row: RowChange | undefined
    const saving: SavedChange = {
      async send() {
        row = startChange()
        const answer = await send(change)

        return { ...answer, note: row.done(after) ? undefined : t('access.out_of_view', { name }) }
      },
      saved,
      failure,
      onUndone: () => row?.undone(),
    }

    return saving
  }
  const othersThan = ({ unit }: Access) => accesses.filter((held) => held.unit.id !== unit.id)

  const changes: AccessEditing & { give: GiveAccessChange } = {
    // Where they already have another role it is that access that changes, and its toast says so.
    give(access, idempotencyKey) {
      const { unit, roleKey } = access
      const isHeld = accesses.some((held) => held.unit.id === unit.id)

      return saving(
        { kind: 'give', unitId: unit.id, roleKey, idempotencyKey },
        {
          saved: t(isHeld ? 'access.changed' : 'access.given', {
            name,
            role: roleName(roleKey),
            place: placeOf(unit),
          }),
          after: [...othersThan(access), access],
        },
      )
    },
    setRole: (access, roleKey) =>
      saving(
        { kind: 'change', unitId: access.unit.id, roleKey },
        {
          saved: t('access.changed', {
            name,
            role: roleName(roleKey),
            place: placeOf(access.unit),
          }),
          after: [...othersThan(access), { ...access, roleKey }],
        },
      ),
    remove: (access) =>
      saving(
        { kind: 'remove', unitId: access.unit.id },
        {
          saved: t('access.removed', { place: placeOf(access.unit) }),
          after: othersThan(access),
        },
      ),
    onlyOne,
  }

  return changes
}
