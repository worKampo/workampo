import { describe, expect, it } from 'vitest'
import type { Actor } from './access-change'
import type { Assignment } from './can'
import {
  ALMACEN_NORTE,
  ALMACEN_SUR,
  accessOf,
  FINANZAS,
  OFICINA_NORTE,
  off,
  on,
  ROOT,
  SEDE_NORTE,
  SEDE_SUR,
  SYSTEM_ROLES,
} from './permissions.test-support'

// Ticket #594: checkMemberRemoval(actor, target), who may remove a person from the company, for removeMember
// (and #414) to use. The same rules as removing each of their accesses (E13–E15), nothing new: nobody removes
// themselves (companies.access_own), nor the owner (companies.access_owner), and the actor needs
// core.members.remove on the unit of every access the person holds; missing on any, the person lies outside
// the actor's branch (companies.not_found). A person with no access at all is seen only from the root.

type MemberRemovalTarget = { memberId: string; isOwner: boolean; accessPaths: readonly string[] }
type MemberRemovalVerdict = { ok: true } | { ok: false; code: string }
type CheckMemberRemoval = (actor: Actor, target: MemberRemovalTarget) => MemberRemovalVerdict

// member-removal.ts does not exist yet: it is loaded at run time, so this file compiles and only its `it.fails`
// tests fail until it does. Its implementer turns this loader into a plain import.
const MODULE = './member-removal'
async function loadCheck(): Promise<CheckMemberRemoval> {
  const module: { checkMemberRemoval: CheckMemberRemoval } = await import(/* @vite-ignore */ MODULE)
  return module.checkMemberRemoval
}

// A recruiter manages people but cannot remove them.
const ROLES = new Map([
  ...SYSTEM_ROLES,
  ['recruiter', ['core.members.view', 'core.members.invite']],
])

const actorOn = (memberId: string, assignments: readonly Assignment[]): Actor => ({
  memberId,
  access: accessOf(assignments, { roles: ROLES }),
})

const ME = 'me'
const rootAdmin = actorOn(ME, [on('admin', ROOT)])
const northAdmin = actorOn(ME, [on('admin', SEDE_NORTE)])
const owner = actorOn(ME, [on('owner', ROOT)])

const ana = (accessPaths: readonly string[]): MemberRemovalTarget => ({
  memberId: 'ana',
  isOwner: false,
  accessPaths,
})

const refused = (code: string) => ({ ok: false, code })

describe('checkMemberRemoval', () => {
  it.fails('nobody removes themselves, not even the owner', async () => {
    const check = await loadCheck()

    expect(check(rootAdmin, { memberId: ME, isOwner: false, accessPaths: [ROOT] })).toEqual(
      refused('companies.access_own'),
    )
    expect(check(owner, { memberId: ME, isOwner: true, accessPaths: [ROOT] })).toEqual(
      refused('companies.access_own'),
    )
  })

  it.fails('the owner is never removed, not even by an admin of the root', async () => {
    const check = await loadCheck()
    const theOwner = { memberId: 'owner', isOwner: true, accessPaths: [ROOT] }

    expect(check(rootAdmin, theOwner)).toEqual(refused('companies.access_owner'))
    // Owner before branch: an admin of Sede Norte is told it is the owner, not that it is out of reach.
    expect(check(northAdmin, theOwner)).toEqual(refused('companies.access_owner'))
  })

  it.fails('an admin of Sede Norte removes someone whose accesses are all inside Sede Norte', async () => {
    const check = await loadCheck()

    expect(check(northAdmin, ana([SEDE_NORTE]))).toEqual({ ok: true })
    expect(check(northAdmin, ana([ALMACEN_NORTE, OFICINA_NORTE]))).toEqual({ ok: true })
  })

  it.fails('someone with an access also in Sede Sur, Finanzas or the root is outside the branch of an admin of Sede Norte', async () => {
    const check = await loadCheck()

    for (const elsewhere of [SEDE_SUR, ALMACEN_SUR, FINANZAS, ROOT])
      expect(check(northAdmin, ana([ALMACEN_NORTE, elsewhere]))).toEqual(
        refused('companies.not_found'),
      )
  })

  it.fails('an admin of the root and the owner remove anyone with accesses anywhere', async () => {
    const check = await loadCheck()

    for (const actor of [rootAdmin, owner])
      expect(check(actor, ana([ROOT, SEDE_SUR, ALMACEN_NORTE, FINANZAS]))).toEqual({ ok: true })
  })

  it.fails('someone with no access at all is removed only with the action on the root', async () => {
    const check = await loadCheck()

    expect(check(rootAdmin, ana([]))).toEqual({ ok: true })
    expect(check(northAdmin, ana([]))).toEqual(refused('companies.not_found'))
  })

  it.fails('a member, a viewer or a recruiter removes nobody: no unit where they hold the action', async () => {
    const check = await loadCheck()

    for (const roleKey of ['member', 'viewer', 'recruiter'])
      for (const accessPaths of [[SEDE_NORTE], []])
        expect(check(actorOn(ME, [on(roleKey, ROOT)]), ana(accessPaths))).toEqual(
          refused('companies.not_found'),
        )
  })

  it.fails('an admin of an inactive Sede Norte removes nobody there', async () => {
    const check = await loadCheck()

    expect(check(actorOn(ME, [off('admin', SEDE_NORTE)]), ana([ALMACEN_NORTE]))).toEqual(
      refused('companies.not_found'),
    )
  })

  it.fails('the order: self before owner, owner before branch', async () => {
    const check = await loadCheck()

    expect(check(northAdmin, { memberId: ME, isOwner: true, accessPaths: [SEDE_SUR] })).toEqual(
      refused('companies.access_own'),
    )
    expect(
      check(northAdmin, { memberId: 'owner', isOwner: true, accessPaths: [SEDE_SUR] }),
    ).toEqual(refused('companies.access_owner'))
  })
})
