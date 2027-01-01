import { env, exports } from 'cloudflare:workers'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { COPIES_QUEUE, consume } from '../../copies/_shared/copies.test-support'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { northwind } from '../../history/history.test-support'
import {
  invitationsApi,
  inviteOne,
  itemFor,
} from '../../invitations/_shared/invitations-api.test-support'
import { settingsApi } from '../../settings/update-company/update-company.test-support'
import { addMember, insertUnit, ownCompany, rootOf } from '../../units/units.test-support'
import { firstStepsApi } from '../_shared/first-steps.test-support'

// Ticket #361: which first steps of a company are done, told from what has happened in it.

describe('the first steps of a company', () => {
  it('@id:companies-361-1 a company just created has the three, in order, and none done', async () => {
    const { company, owner } = await ownCompany()

    const response = await firstStepsApi(company.slug).read(owner.token)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      items: [
        { key: 'review_company', isDone: false },
        { key: 'organize_structure', isDone: false },
        { key: 'invite_team', isDone: false },
      ],
    })
  })

  it('@id:companies-361-2 another default language leaves the company reviewed', async () => {
    const { company, owner } = await ownCompany()

    await settingsApi(company.slug).update(owner.token, { defaultLanguage: 'en' })

    expect(await firstStepsApi(company.slug).done(owner.token)).toEqual(['review_company'])
  })

  it('@id:companies-361-2 another name does too, before its entry is in the history and after', async () => {
    const { company, owner } = await ownCompany()
    const settings = settingsApi(company.slug)
    const steps = firstStepsApi(company.slug)

    await settings.update(owner.token, { name: 'Northwind Global' })

    expect(await steps.done(owner.token)).toEqual(['review_company'])
    await consume(COPIES_QUEUE, settings.sent)
    expect(await steps.done(owner.token)).toEqual(['review_company'])
  })

  it('@id:companies-830-2 a unit added leaves the structure organized for every administrator, also once deactivated', async () => {
    const { company, owner } = await ownCompany()
    const admin = await addMember(company, { roles: [{ role: 'admin' }] })
    const steps = firstStepsApi(company.slug)
    expect(await steps.done(owner.token)).not.toContain('organize_structure')

    const unit = await insertUnit(company, {
      name: 'Sede Norte',
      kind: 'Sede',
      parent: rootOf(company),
    })

    expect(await steps.done(owner.token)).toContain('organize_structure')
    expect(await steps.done(admin.token)).toContain('organize_structure')
    await env.DB_SHARD_1.prepare('UPDATE core_unit SET is_active = 0 WHERE id = ?')
      .bind(unit.id)
      .run()
    expect(await steps.done(owner.token)).toContain('organize_structure')
  })

  it('@id:companies-361-3 an invitation sent is the team invited, also once cancelled', async () => {
    const { company, owner } = await ownCompany()
    const caller = { token: owner.token, company }
    const steps = firstStepsApi(company.slug)

    const { id } = await inviteOne(caller, itemFor(company.id))

    expect(await steps.done(owner.token)).toEqual(['invite_team'])
    expect((await invitationsApi(caller).cancel(id)).ok).toBe(true)
    expect(await steps.done(owner.token)).toEqual(['invite_team'])
  })

  it('@id:companies-361-5 a company that has or had more people is done, with no invitation', async () => {
    const { company, owner } = await ownCompany()
    const steps = firstStepsApi(company.slug)
    const luis = await addMember(company, { roles: [{ role: 'admin' }] })

    expect(await steps.done(owner.token)).toEqual(['invite_team'])

    const left = await exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/leave`, {
      method: 'POST',
      headers: {
        'CF-Connecting-IP': newIp(),
        Origin: ORIGIN,
        Cookie: `__Host-session=${luis.token}`,
      },
    })
    expect(left.status).toBe(204)
    expect(await steps.done(owner.token)).toEqual(['invite_team'])
  })

  it('what happens in another company does not count', async () => {
    const { company, owner } = await ownCompany()
    const other = await northwind()
    await settingsApi(other.company.slug).update(other.owner.token, { defaultLanguage: 'en' })
    await inviteOne({ token: other.owner.token, company: other.company }, itemFor(other.company.id))

    expect(await firstStepsApi(company.slug).done(owner.token)).toEqual([])
  })
})

describe('who reads them', () => {
  it('@id:companies-361-3 an administrator of the whole company reads the same as the owner', async () => {
    const { company, owner, luis } = await northwind()
    const steps = firstStepsApi(company.slug)

    expect(await steps.done(luis.token)).toEqual(await steps.done(owner.token))
  })

  it('@id:companies-361-4 a member, a viewer or an administrator of one branch gets 403 and no step', async () => {
    const { company, tree } = await northwind()
    const people = [
      await addMember(company, { roles: [{ role: 'member' }] }),
      await addMember(company, { roles: [{ role: 'viewer' }] }),
      await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] }),
    ]

    for (const { token } of people)
      await expectProblem(await firstStepsApi(company.slug).read(token), {
        status: 403,
        code: 'companies.forbidden',
      })
  })

  it('someone outside gets 404, and without a session 401', async () => {
    const { company } = await ownCompany()
    const outsider = await newSession()
    const steps = firstStepsApi(company.slug)

    await expectProblem(await steps.read(outsider.token), {
      status: 404,
      code: 'companies.not_found',
    })
    expect((await steps.read()).status).toBe(401)
  })
})
