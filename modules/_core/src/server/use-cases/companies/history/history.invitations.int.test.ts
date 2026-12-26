import { describe, expect, it } from 'vitest'
import {
  type Invitation,
  invitationsApi,
  invite,
  inviteOne,
  itemFor,
  tokenOf,
} from '../invitations/_shared/invitations-api.test-support'
import { northwindWithPeople } from '../members/_shared/northwind.test-support'
import { entriesOf } from './history.test-support'
import { historyCall, historyPage } from './list-history/list-history.test-support'

// Ticket #411, E6: inviting, renewing and cancelling each leave their entry, about the invitation, read with its email.

async function world() {
  const northwind = await northwindWithPeople()
  const { owner, company } = northwind

  return {
    ...northwind,
    asOwnerToken: { token: owner.token, company },
    reader: { token: owner.token, slug: company.slug },
  }
}

const invitationEntries = async (companyId: string) =>
  (await entriesOf(companyId)).filter((entry) => entry.action.startsWith('core.members.invit'))

const targetOf = ({ id, email }: Invitation) => ({
  type: 'member',
  userId: id,
  name: email,
  state: 'invited',
})

describe('the history of the invitations', () => {
  it('@id:companies-411-6 each person invited has an entry with who, whom, the role and the unit', async () => {
    const { asOwnerToken, reader, company, tree, owner } = await world()

    const invitations = await invite(asOwnerToken, [
      itemFor(tree.almacenNorte.id, { name: 'ana' }),
      itemFor(tree.almacenNorte.id, { name: 'luis' }),
    ])

    const stored = await invitationEntries(company.id)
    expect(
      stored.map((entry) => `${entry.action} ${entry.target_type} ${entry.target_id}`).sort(),
    ).toEqual(invitations.map(({ id }) => `core.members.invited member ${id}`).sort())
    const { items } = await historyPage(reader)
    for (const invitation of invitations) {
      const item = items.find(
        (entry) => entry.target.type === 'member' && entry.target.userId === invitation.id,
      )
      expect(item).toMatchObject({
        action: 'core.members.invited',
        actor: { type: 'person', userId: owner.userId },
        target: targetOf(invitation),
        createdAt: expect.any(String),
        units: [{ id: tree.almacenNorte.id, name: 'Almacén Norte' }],
      })
      expect(item?.changes).toHaveLength(2)
      expect(item?.changes).toEqual(
        expect.arrayContaining([
          { field: 'role', type: 'role', before: null, after: 'member' },
          {
            field: 'unit',
            type: 'unit',
            before: null,
            after: { id: tree.almacenNorte.id, name: 'Almacén Norte', isRoot: false },
          },
        ]),
      )
    }
  })

  it('@id:companies-411-6 a renewal has no changes and a cancellation says what is taken back', async () => {
    const { asOwnerToken, reader, tree } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(tree.finanzas.id))
    expect((await invitationsApi(asOwnerToken).renew(invitation.id)).status).toBe(200)
    expect((await invitationsApi(asOwnerToken).cancel(invitation.id)).status).toBe(204)

    const { items } = await historyPage(reader)
    const of = (action: string) => items.find((item) => item.action === action)

    expect(of('core.members.invitation_renewed')).toMatchObject({
      target: targetOf(invitation),
      changes: [],
      units: [{ id: tree.finanzas.id }],
    })
    const cancelled = of('core.members.invitation_cancelled')
    expect(cancelled).toMatchObject({
      target: targetOf(invitation),
      units: [{ id: tree.finanzas.id }],
    })
    expect(cancelled?.changes).toHaveLength(2)
    expect(cancelled?.changes).toEqual(
      expect.arrayContaining([
        { field: 'role', type: 'role', before: 'member', after: null },
        {
          field: 'unit',
          type: 'unit',
          before: { id: tree.finanzas.id, name: 'Finanzas', isRoot: false },
          after: null,
        },
      ]),
    )
  })

  it('@id:companies-411-29 neither the entries nor their records carry a token', async () => {
    const { asOwnerToken, reader, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    const renewal = await invitationsApi(asOwnerToken).renew(invitation.id)
    expect(renewal.status).toBe(200)
    const tokens = [tokenOf(invitation), tokenOf(await renewal.json<Invitation>())]

    const answers = [await (await historyCall(reader, {})).text()]
    for (const { id } of (await historyPage(reader)).items)
      answers.push(await (await historyCall(reader, { path: `/${id}` })).text())
    answers.push(JSON.stringify(await entriesOf(company.id)))

    expect(answers[0]).toContain(invitation.email)
    for (const answer of answers) for (const token of tokens) expect(answer).not.toContain(token)
  })

  it('@id:companies-411-32 inviting, renewing and cancelling are not undone', async () => {
    const { asOwnerToken, reader, company } = await world()
    const invitation = await inviteOne(asOwnerToken, itemFor(company.id))
    expect((await invitationsApi(asOwnerToken).renew(invitation.id)).status).toBe(200)
    expect((await invitationsApi(asOwnerToken).cancel(invitation.id)).status).toBe(204)
    const entries = await invitationEntries(company.id)
    expect(entries).toHaveLength(3)

    for (const { id } of entries) {
      const response = await historyCall(reader, { method: 'POST', path: `/${id}/undo` })
      expect(response.ok).toBe(false)
      expect(response.status).toBeLessThan(500)
    }
    expect(await invitationEntries(company.id)).toEqual(entries)
  })
})
