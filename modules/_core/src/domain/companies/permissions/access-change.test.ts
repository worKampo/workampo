import { describe, expect, it } from 'vitest'
import {
  type AccessChange,
  type Actor,
  ALMACEN_NORTE,
  type Assignment,
  accessOf,
  loadAccessChange,
  OFICINA_NORTE,
  off,
  on,
  ROOT,
  SEDE_NORTE,
  SEDE_SUR,
  SYSTEM_ROLES,
  type Target,
} from './permissions.test-support'

// Ticket #74: checkAccessChange(actor, change), the rules of giving, changing and removing an access, for #413
// and #414 to use. In this order: nobody touches their own accesses (companies.access_own); the owner's are not
// touched and the owner role is never given (companies.access_owner); the access's unit must be one where the
// actor manages people, else it lies outside their branch (companies.not_found); and the role given must hold
// no action the actor lacks on that unit (companies.role_not_held).

// A role only these tests know, whose actions an admin of the root lacks: transferring the company is the owner's.
const ROLES = new Map([
  ...SYSTEM_ROLES,
  ['heir', ['core.company.transfer']],
  ['editor', ['core.company.edit']],
])

const actorOn = (memberId: string, assignments: readonly Assignment[]): Actor => ({
  memberId,
  access: accessOf(assignments, { roles: ROLES }),
})

const ME = 'me'
const ANA: Target = { memberId: 'ana', isOwner: false }
const LUIS: Target = { memberId: 'luis', isOwner: false }
const OWNER: Target = { memberId: 'owner', isOwner: true }
const SELF: Target = { memberId: ME, isOwner: false }

const rootAdmin = actorOn(ME, [on('admin', ROOT)])
const northAdmin = actorOn(ME, [on('admin', SEDE_NORTE)])

const refused = (code: string) => ({ ok: false, code })

describe('checkAccessChange', () => {
  it.fails('@id:companies-74-13 an admin of the root cannot give, change or remove their own access', async () => {
    const { checkAccessChange } = await loadAccessChange()
    const mine = { roleKey: 'admin', unitPath: ROOT }
    const changes: AccessChange[] = [
      { kind: 'give', target: SELF, roleKey: 'member', unitPath: SEDE_NORTE },
      { kind: 'change', target: SELF, access: mine, roleKey: 'viewer' },
      { kind: 'remove', target: SELF, access: mine },
    ]

    for (const change of changes)
      expect(checkAccessChange(rootAdmin, change)).toEqual(refused('companies.access_own'))
  })

  it.fails('@id:companies-74-13 the owner cannot touch their own accesses either', async () => {
    const { checkAccessChange } = await loadAccessChange()
    const owner = actorOn(ME, [on('owner', ROOT)])

    expect(
      checkAccessChange(owner, {
        kind: 'remove',
        target: { memberId: ME, isOwner: true },
        access: { roleKey: 'owner', unitPath: ROOT },
      }),
    ).toEqual(refused('companies.access_own'))
  })

  it.fails('@id:companies-74-14 the owner’s accesses are not changed, removed nor added to, and the owner role is never given', async () => {
    const { checkAccessChange } = await loadAccessChange()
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

  it.fails('@id:companies-74-14 an access holding the owner role is the owner’s, whoever the target is said to be', async () => {
    const { checkAccessChange } = await loadAccessChange()

    expect(
      checkAccessChange(rootAdmin, {
        kind: 'remove',
        target: ANA,
        access: { roleKey: 'owner', unitPath: ROOT },
      }),
    ).toEqual(refused('companies.access_owner'))
  })

  it.fails('@id:companies-74-15 an admin of Sede Norte cannot change or remove an access in Sede Sur: outside the branch', async () => {
    const { checkAccessChange } = await loadAccessChange()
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

  it.fails('@id:companies-74-15 the same admin changes and removes Ana’s access in Almacén Norte', async () => {
    const { checkAccessChange } = await loadAccessChange()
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

  it.fails('@id:companies-74-15 an access on an inactive unit of the actor gives no branch', async () => {
    const { checkAccessChange } = await loadAccessChange()
    const offNorth = actorOn(ME, [off('admin', SEDE_NORTE)])

    expect(
      checkAccessChange(offNorth, {
        kind: 'remove',
        target: ANA,
        access: { roleKey: 'member', unitPath: ALMACEN_NORTE },
      }),
    ).toEqual(refused('companies.not_found'))
  })

  it.fails('@id:companies-74-16 an admin of Sede Norte gives admin, member or viewer in Sede Norte or inside it', async () => {
    const { checkAccessChange } = await loadAccessChange()

    for (const roleKey of ['admin', 'member', 'viewer'])
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
        expect(
          checkAccessChange(northAdmin, { kind: 'give', target: LUIS, roleKey, unitPath }),
        ).toEqual({ ok: true })
  })

  it.fails('@id:companies-74-16 a role with an action the actor lacks on that unit is refused: not held there', async () => {
    const { checkAccessChange } = await loadAccessChange()

    // Transferring is the owner's: an admin of the root lacks it everywhere.
    expect(
      checkAccessChange(rootAdmin, { kind: 'give', target: LUIS, roleKey: 'heir', unitPath: ROOT }),
    ).toEqual(refused('companies.role_not_held'))
    // Editing the company counts only on the root: an admin of Sede Norte lacks it in Sede Norte.
    expect(
      checkAccessChange(northAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'editor',
        unitPath: SEDE_NORTE,
      }),
    ).toEqual(refused('companies.role_not_held'))
    expect(
      checkAccessChange(northAdmin, {
        kind: 'change',
        target: ANA,
        access: { roleKey: 'member', unitPath: ALMACEN_NORTE },
        roleKey: 'editor',
      }),
    ).toEqual(refused('companies.role_not_held'))
  })

  it.fails('@id:companies-74-16 the admin of the root gives the company edit role on the root, which it holds', async () => {
    const { checkAccessChange } = await loadAccessChange()

    expect(
      checkAccessChange(rootAdmin, {
        kind: 'give',
        target: LUIS,
        roleKey: 'editor',
        unitPath: ROOT,
      }),
    ).toEqual({ ok: true })
  })

  it.fails('@id:companies-74-16 a member or a viewer gives nothing anywhere: no unit where they manage people', async () => {
    const { checkAccessChange } = await loadAccessChange()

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

  it.fails('@id:companies-74-14 the order: self before owner, owner before branch, branch before role', async () => {
    const { checkAccessChange } = await loadAccessChange()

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
