import { describe, expect, it } from 'vitest'
import {
  OFICINA_NORTE,
  on,
  permissionsOf,
  ROOT,
  SEDE_NORTE,
  SEDE_SUR,
  SYSTEM_ROLES,
} from '../../permissions/_shared/permissions.test-support'
import { checkInvitationAccess } from './invitation-access'

// Someone who manages people but no units, so an administrator can do more than them.
const ROLES = new Map([
  ...SYSTEM_ROLES,
  ['recruiter', ['core.members.view', 'core.members.invite']],
])

const owner = permissionsOf([on('owner', ROOT)])
const northAdmin = permissionsOf([on('admin', SEDE_NORTE)])
const recruiter = permissionsOf([on('recruiter', ROOT)], { roles: ROLES })
const outside = { ok: false, code: 'companies.not_found' }
const notHeld = { ok: false, code: 'companies.role_not_held' }

describe('checkInvitationAccess', () => {
  it.each(['admin', 'member', 'viewer'])(
    'who administers a unit invites with the role %s to it and inside it',
    (roleKey) => {
      for (const unitPath of [SEDE_NORTE, OFICINA_NORTE])
        expect(checkInvitationAccess(northAdmin, { roleKey, unitPath })).toEqual({
          ok: true,
          roleKey,
        })
    },
  )

  it('a unit above or in another branch does not exist for them, whatever the role', () => {
    for (const unitPath of [ROOT, SEDE_SUR])
      for (const roleKey of ['viewer', 'owner'])
        expect(checkInvitationAccess(northAdmin, { roleKey, unitPath })).toEqual(outside)
  })

  it('nobody invites with the owner role, not even the owner', () => {
    expect(checkInvitationAccess(owner, { roleKey: 'owner', unitPath: ROOT })).toEqual(notHeld)
  })

  it('refuses a role that can do more than who invites', () => {
    expect(checkInvitationAccess(recruiter, { roleKey: 'admin', unitPath: ROOT })).toEqual(notHeld)
  })

  it('a member or a viewer invites nobody', () => {
    for (const role of ['member', 'viewer'])
      expect(
        checkInvitationAccess(permissionsOf([on(role, ROOT)]), {
          roleKey: 'viewer',
          unitPath: ROOT,
        }),
      ).toEqual(outside)
  })
})
