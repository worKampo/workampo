import { describe, expect, it } from 'vitest'
import {
  type AccessChange,
  type AccessTarget,
  type Actor,
  checkAccessChange,
} from './access-change'
import type { Assignment } from './can'
import {
  ALMACEN_NORTE,
  accessOf,
  OFICINA_NORTE,
  off,
  on,
  ROOT,
  SEDE_NORTE,
  SEDE_SUR,
  SYSTEM_ROLES,
} from './permissions.test-support'

// Ticket #74: checkAccessChange(actor, change), the rules of giving, changing and removing an access, for #413
// and #414 to use. In this order: nobody touches their own accesses (companies.access_own); the owner's are not
// touched and the owner role is never given (companies.access_owner); the access's unit must be one where the
// actor manages people, else it lies outside their branch (companies.not_found); and the role given must hold
// no action the actor lacks on that unit (companies.role_not_held).

// Roles only these tests know: transferring the company is the owner's, so an admin of the root lacks it; editing
// the company counts only on the root; a recruiter manages people but no units.
const ROLES = new Map([
  ...SYSTEM_ROLES,
  ['heir', ['core.company.transfer']],
  ['editor', ['core.company.edit']],
  ['recruiter', ['core.members.view', 'core.members.invite']],
])

const actorOn = (memberId: string, assignments: readonly Assignment[]): Actor => ({
  memberId,
  access: accessOf(assignments, { roles: ROLES }),
})

const ME = 'me'
const ANA: AccessTarget = { memberId: 'ana', isOwner: false }
const LUIS: AccessTarget = { memberId: 'luis', isOwner: false }
const OWNER: AccessTarget = { memberId: 'owner', isOwner: true }
const SELF: AccessTarget = { memberId: ME, isOwner: false }

const rootAdmin = actorOn(ME, [on('admin', ROOT)])
const northAdmin = actorOn(ME, [on('admin', SEDE_NORTE)])

const refused = (code: string) => ({ ok: false, code })

describe('checkAccessChange', () => {
  it('@id:companies-74-13 an admin of the root cannot give, change or remove their own access', () => {
    const mine = { roleKey: 'admin', unitPath: ROOT }
    const changes: AccessChange[] = [
      { kind: 'give', target: SELF, roleKey: 'member', unitPath: SEDE_NORTE },
      { kind: 'change', target: SELF, access: mine, roleKey: 'viewer' },
      { kind: 'remove', target: SELF, access: mine },
    ]

    for (const change of changes)
      expect(checkAccessChange(rootAdmin, change)).toEqual(refused('companies.access_own'))
  })

  it('@id:companies-74-13 the owner cannot touch their own accesses either', () => {
    const owner = actorOn(ME, [on('owner', ROOT)])

    expect(
      checkAccessChange(owner, {
        kind: 'remove',
        target: { memberId: ME, isOwner: true },
        access: { roleKey: 'owner', unitPath: ROOT },
      }),
    ).toEqual(refused('companies.access_own'))
  })

  it('@id:companies-74-14 the owner’s accesses are not changed, removed nor added to, and the owner role is never given', () => {
    const ownerAccess = { roleKey: 'owner', unitPath: ROOT }
    const changes: AccessChange[] = [
      { kind: 'change', target: OWNER, access: ownerAccess, roleKey: 'admin' },
      { kind: 'remove', target: OWNER, access: ownerAccess },
      { kind: 'give', target: OWNER, roleKey: 'viewer', unitPath: SEDE_NORTE },
      { kind: 'give', target: LUIS, roleKey: 'owner', unitPath: ROOT },
      { kind: 'give', target: LUIS, roleKey: 'owner', unitPath: SEDE_NORTE },
      {
        kind: 'change',
        target: ANA,
        access: { roleKey: 'member', unitPath: SEDE_NORTE },
        roleKey: 'owner',
      },
    ]

    for (const change of changes)
      expect(checkAccessChange(rootAdmin, change)).toEqual(refused('companies.access_owner'))
  })

  it('@id:companies-74-14 an access holding the owner role is the owner’s, whoever the target is said to be', () => {
    expect(
      checkAccessChange(rootAdmin, {
        kind: 'remove',
        target: ANA,
        access: { roleKey: 'owner', unitPath: ROOT },
      }),
    ).toEqual(refused('companies.access_owner'))
  })

  it('@id:companies-74-15 an admin of Sede Norte cannot change or remove an access in Sede Sur: outside the branch', () => {
    const inSur = { roleKey: 'member', unitPath: SEDE_SUR }

    expect(
      checkAccessChange(northAdmin, {
        kind: 'change',
        target: ANA,
        access: inSur,
        roleKey: 'viewer',
      }),
    ).toEqual(refused('companies.not_found'))
    expect(checkAccessChange(northAdmin, { kind: 'remove', target: ANA, access: inSur })).toEqual(
      refused('companies.not_found'),
    )
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: ANA,
        roleKey: 'viewer',
        unitPath: SEDE_SUR,
      }),
    ).toEqual(refused('companies.not_found'))
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: ANA,
        roleKey: 'viewer',
        unitPath: ROOT,
      }),
    ).toEqual(refused('companies.not_found'))
  })

  it('@id:companies-74-15 the same admin changes and removes Ana’s access in Almacén Norte', () => {
    const inAlmacen = { roleKey: 'member', unitPath: ALMACEN_NORTE }

    expect(
      checkAccessChange(northAdmin, {
        kind: 'change',
        target: ANA,
        access: inAlmacen,
        roleKey: 'admin',
      }),
    ).toEqual({ ok: true })
    expect(
      checkAccessChange(northAdmin, { kind: 'remove', target: ANA, access: inAlmacen }),
    ).toEqual({
      ok: true,
    })
  })

  it('@id:companies-74-15 an access on an inactive unit of the actor gives no branch', () => {
    const offNorth = actorOn(ME, [off('admin', SEDE_NORTE)])

    expect(
      checkAccessChange(offNorth, {
        kind: 'remove',
        target: ANA,
        access: { roleKey: 'member', unitPath: ALMACEN_NORTE },
      }),
    ).toEqual(refused('companies.not_found'))
  })

  it('@id:companies-74-16 an admin of Sede Norte gives admin, member or viewer in Sede Norte or inside it', () => {
    for (const roleKey of ['admin', 'member', 'viewer'])
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
        expect(
          checkAccessChange(northAdmin, { kind: 'give', target: LUIS, roleKey, unitPath }),
        ).toEqual({ ok: true })
  })

  it('@id:companies-74-16 a role with an action the actor lacks on that unit is refused: not held there', () => {
    // Transferring is the owner's: an admin of the root lacks it everywhere.
    expect(
      checkAccessChange(rootAdmin, { kind: 'give', target: LUIS, roleKey: 'heir', unitPath: ROOT }),
    ).toEqual(refused('companies.role_not_held'))
    // Managing units reaches only inside the unit: a recruiter of Sede Norte, who manages people there but no
    // units, cannot give it in Almacén Norte.
    const recruiter = actorOn(ME, [on('recruiter', SEDE_NORTE)])
    expect(
      checkAccessChange(recruiter, {
        kind: 'give',
        target: LUIS,
        roleKey: 'admin',
        unitPath: ALMACEN_NORTE,
      }),
    ).toEqual(refused('companies.role_not_held'))
    expect(
      checkAccessChange(recruiter, {
        kind: 'change',
        target: ANA,
        access: { roleKey: 'member', unitPath: ALMACEN_NORTE },
        roleKey: 'admin',
      }),
    ).toEqual(refused('companies.role_not_held'))
    // A role key that is not a system role is never held.
    expect(
      checkAccessChange(rootAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'auditor',
        unitPath: SEDE_NORTE,
      }),
    ).toEqual(refused('companies.role_not_held'))
  })

  it('@id:companies-74-16 a company action given below the root reaches nothing there, so it asks nothing of the actor', () => {
    // The administrator role holds the company edit too, and an admin of Sede Norte gives it in its branch (E16):
    // a role with only that action is no different.
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'editor',
        unitPath: SEDE_NORTE,
      }),
    ).toEqual({ ok: true })
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'editor',
        unitPath: ROOT,
      }),
    ).toEqual(refused('companies.not_found'))
  })

  it('@id:companies-74-16 the admin of the root gives the company edit role on the root, which it holds', () => {
    expect(
      checkAccessChange(rootAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'editor',
        unitPath: ROOT,
      }),
    ).toEqual({ ok: true })
  })

  it('@id:companies-74-16 a member or a viewer gives nothing anywhere: no unit where they manage people', () => {
    for (const roleKey of ['member', 'viewer'])
      expect(
        checkAccessChange(actorOn(ME, [on(roleKey, ROOT)]), {
          kind: 'give',
          target: LUIS,
          roleKey: 'viewer',
          unitPath: SEDE_NORTE,
        }),
      ).toEqual(refused('companies.not_found'))
  })

  it('@id:companies-74-14 the order: self before owner, owner before branch, branch before role', () => {
    expect(
      checkAccessChange(rootAdmin, {
        kind: 'give',
        target: SELF,
        roleKey: 'owner',
        unitPath: ROOT,
      }),
    ).toEqual(refused('companies.access_own'))
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'owner',
        unitPath: SEDE_SUR,
      }),
    ).toEqual(refused('companies.access_owner'))
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'heir',
        unitPath: SEDE_SUR,
      }),
    ).toEqual(refused('companies.not_found'))
  })
})
