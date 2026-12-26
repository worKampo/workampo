import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import {
  addAccess,
  inviteOne,
  itemFor,
  rowOfInvitation,
  tokenOf,
} from '../../invitations/_shared/invitations-api.test-support'
import { ownCompany, seedNorthwind } from '../../units/units.test-support'
import { invitationRepo } from './invitation.d1.repo'
import { invitationCreationRepo } from './invitation-creation.d1.repo'

// Ticket #411: what the writes check themselves, whatever was read before, and what a write that fails says.

const SHARD = 'shard-1'
const AT = '2026-12-22T10:00:00.000Z'
const EXPIRES = '2026-12-29T10:00:00.000Z'

async function world() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  const caller = { token: owner.token, company }
  const { almacenNorte } = tree
  const invitation = await inviteOne(caller, itemFor(almacenNorte.id))
  const by = { userId: owner.userId, requestId: 'request-411' }
  const access = { roleKey: 'member', unitId: almacenNorte.id, unitPath: almacenNorte.path }
  const change = { tenantId: company.id, id: invitation.id, above: [], by, at: AT }
  const renewal = { token: 'another-token', expiresAt: EXPIRES, renewedBefore: AT }

  return { company, tree, caller, invitation, by, access, change, renewal }
}

// Everything an error says, its causes included.
function told(error: unknown): string {
  if (!(error instanceof Error)) return JSON.stringify(error) ?? ''

  return [error.message, error.stack, JSON.stringify(error), told(error.cause)].join('\n')
}

const failureOf = (writing: Promise<unknown>) =>
  writing.then(
    () => {
      throw new Error('it wrote')
    },
    (error: unknown) => told(error),
  )

describe('renewing and cancelling an invitation whose units changed after reading them', () => {
  it('@id:companies-411-26 with a unit moved, nothing is written; where it was read, it is', async () => {
    const { company, invitation, access, change, renewal } = await world()
    const repo = await invitationRepo(env, SHARD)
    const row = await rowOfInvitation(company, invitation.id)
    const entries = (await entriesOf(company.id)).length
    const moved = {
      ...change,
      accesses: [{ ...access, unitPath: `${company.id}/${access.unitId}/` }],
    }

    expect(await repo.renew(moved, renewal)).toBe(false)
    expect(await repo.cancel(moved)).toBe(false)
    expect(await rowOfInvitation(company, invitation.id)).toEqual(row)
    expect(await entriesOf(company.id)).toHaveLength(entries)

    expect(await repo.renew({ ...change, accesses: [access] }, renewal)).toBe(true)
    expect(await repo.cancel({ ...change, accesses: [access] })).toBe(true)
  })

  it('@id:companies-411-26 with an access more than those read, nothing is written', async () => {
    const { company, tree, invitation, access, change, renewal } = await world()
    const repo = await invitationRepo(env, SHARD)
    await addAccess(company, { id: invitation.id, roleKey: 'viewer', unitId: tree.sedeSur.id })

    expect(await repo.renew({ ...change, accesses: [access] }, renewal)).toBe(false)
    expect(await repo.cancel({ ...change, accesses: [access] })).toBe(false)
    expect((await rowOfInvitation(company, invitation.id)).status).toBe('pending')
  })
})

describe('a write that fails', () => {
  it('@id:companies-411-29 its error does not carry the token of any link', async () => {
    const { company, tree, caller, invitation, by, access, change, renewal } = await world()
    const taken = tokenOf(await inviteOne(caller, itemFor(company.id)))
    const repo = await invitationRepo(env, SHARD)
    const creation = await invitationCreationRepo(env, SHARD)

    // The token of another invitation, which the table refuses.
    const failures = [
      await failureOf(repo.renew({ ...change, accesses: [access] }, { ...renewal, token: taken })),
      await failureOf(
        creation.create({
          tenantId: company.id,
          items: [
            { email: 'eva@northwind.example', token: taken, roleKey: 'member', unit: tree.sedeSur },
          ],
          expiresAt: EXPIRES,
          limit: { perCompany: 1000, since: AT },
          request: { idempotencyKey: crypto.randomUUID(), bodyHash: 'hash' },
          by,
          at: AT,
        }),
      ),
    ]

    for (const failure of failures) {
      expect(failure).toContain('UNIQUE')
      expect(failure).not.toContain(taken)
    }
    expect((await rowOfInvitation(company, invitation.id)).status).toBe('pending')
  })
})
