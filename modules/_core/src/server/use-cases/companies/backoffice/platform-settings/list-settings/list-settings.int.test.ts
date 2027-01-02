import { env } from 'cloudflare:workers'
import { expectProblem, newEmail } from '@workampo/server/testing/api-requests'
import { beforeEach, describe, expect, it } from 'vitest'
import { sessionToken, signIn } from '../../../../access/access.test-support'
import {
  addCompany,
  addUser,
} from '../../../../access/backoffice/_shared/all-users/all-users.test-support'
import { bo, staffInside } from '../../../../access/staff.test-support'
import {
  forgetSettings,
  type Listed,
  OWNED,
  PEOPLE,
  PLACES,
  type Setting,
  settingsAs,
  VIEWS,
} from '../_shared/platform-settings/platform-settings.test-support'

// Ticket #828: the list of the settings, the general ones and the exceptions.

beforeEach(forgetSettings)

const whoOf = ({ person, company }: Setting) =>
  [person?.name, company?.name].filter(Boolean).join(' · ') || 'todos'
const shown = ({ items }: Listed) => items.map((item) => [item.key, whoOf(item), item.value])

// An exception of each kind, and a general one changed.
async function withSome() {
  const support = await settingsAs('support')
  const northwind = await addCompany('Northwind Ñandú')
  const contoso = await addCompany('Contoso')
  const bea = await addUser({ name: 'Bea', companies: [{ company: northwind }] })
  await support.created({ key: PEOPLE, companyId: northwind, value: 50 })
  await support.created({ key: PEOPLE, companyId: contoso, value: null })
  await support.created({ key: OWNED, personId: bea.id, value: 7 })
  await support.created({ key: VIEWS, companyId: northwind, personId: bea.id, value: 40 })
  const admin = await settingsAs('admin')
  await admin.changed(PLACES, { value: 300, reason: 'Se quedaba corto' })

  return { support, admin, northwind, contoso, bea }
}

describe('the list of settings', () => {
  it('the general ones are there though nobody changed them, with no last change', async () => {
    const { list } = await settingsAs('support')

    const listed = await list()

    expect(shown(listed)).toEqual([
      [OWNED, 'todos', 3],
      [PLACES, 'todos', 200],
      [PEOPLE, 'todos', 25],
      [VIEWS, 'todos', 20],
    ])
    expect(listed.items.every(({ id, key, lastChange }) => id === key && !lastChange)).toBe(true)
  })

  it('they go by name in the language of who asks', async () => {
    const { list, email } = await settingsAs('support')
    await env.DB_GLOBAL.prepare("UPDATE core_user SET language = 'en' WHERE email = ?")
      .bind(email)
      .run()

    // Companies owned, People per company, Places per company, Saved views.
    expect((await list()).items.map(({ key }) => key)).toEqual([OWNED, PEOPLE, PLACES, VIEWS])
    expect((await list('?sort=-name')).items[0]?.key).toBe(VIEWS)
  })

  it('@id:companies-828-1 each exception goes under its general one, by name, with its last change', async () => {
    const { support, admin } = await withSome()

    const listed = await support.list()

    expect(shown(listed)).toEqual([
      [OWNED, 'todos', 3],
      [OWNED, 'Bea', 7],
      [PLACES, 'todos', 300],
      [PEOPLE, 'todos', 25],
      [PEOPLE, 'Contoso', null],
      [PEOPLE, 'Northwind Ñandú', 50],
      [VIEWS, 'todos', 20],
      [VIEWS, 'Bea · Northwind Ñandú', 40],
    ])
    expect(listed.items.map(({ lastChange }) => lastChange?.reason ?? null)).toEqual([
      null,
      'Crecen',
      'Se quedaba corto',
      null,
      'Crecen',
      'Crecen',
      null,
      'Crecen',
    ])
    expect(listed.items[2]?.lastChange?.by).toBe(admin.email)
  })

  it('the figures of the filters count all of it, whatever is asked', async () => {
    const { support, northwind, contoso } = await withSome()

    const { total, counts, companies } = await support.list('?f.for=person')

    expect(total).toBe(1)
    expect(counts).toEqual({
      key: { [PEOPLE]: 3, [PLACES]: 1, [OWNED]: 2, [VIEWS]: 2 },
      for: { all: 4, company: 2, person: 1, member: 1 },
      company: { [northwind]: 2, [contoso]: 1 },
    })
    expect(companies.map(({ name }) => name)).toEqual(['Contoso', 'Northwind Ñandú'])
  })

  it('is filtered by setting, for whom and company, with the search and every sort at once', async () => {
    const { support, northwind } = await withSome()

    for (const sort of ['name', '-who', 'value', '-changed'])
      expect(
        shown(
          await support.list(
            `?q=nandu&f.key=${PEOPLE},${VIEWS}&f.for=company&f.company=${northwind}&sort=${sort}`,
          ),
        ),
      ).toEqual([[PEOPLE, 'Northwind Ñandú', 50]])
  })

  it('finds by company, by person, by email and by the name of the setting in any language', async () => {
    const { support, bea } = await withSome()
    const total = async (q: string) => (await support.list(`?q=${encodeURIComponent(q)}`)).total

    expect(await total('contoso')).toBe(1)
    expect(await total('bea')).toBe(2)
    expect(await total(bea.email)).toBe(2)
    for (const name of ['lugares', 'PLACES per', 'llocs']) expect(await total(name)).toBe(1)
    expect(await total('nadie')).toBe(0)
  })

  it('no limit is more than any figure, and who changed nothing goes last by date', async () => {
    const { support } = await withSome()

    expect(
      shown(await support.list('?sort=-value&pageSize=2')).map(([, , value]) => value),
    ).toEqual([null, 300])
    const byDate = await support.list('?sort=changed')
    expect(byDate.items.slice(-3).every(({ lastChange }) => lastChange === null)).toBe(true)
  })

  it('refuses a filter it does not have', async () => {
    const { cookie } = await staffInside('support')

    await expectProblem(await bo('/settings?f.for=nobody', { cookie }), {
      status: 400,
      code: 'companies.invalid_request',
    })
  })
})

describe('who may ask', () => {
  it('a session of the app, or none, gets nothing and changes nothing', async () => {
    const token = sessionToken(await signIn({ email: newEmail() }))

    for (const cookie of [undefined, `__Host-session=${token}`, `__Host-bo-session=${token}`]) {
      const reason = 'x'
      for (const response of [
        await bo('/settings', { cookie }),
        await bo(`/settings/${PEOPLE}`, { cookie }),
        await bo('/settings', { cookie, method: 'POST', body: {} }),
        await bo(`/settings/${PEOPLE}`, { cookie, method: 'PATCH', body: { value: 1, reason } }),
        await bo('/settings/one/remove', { cookie, method: 'POST', body: { reason } }),
      ])
        await expectProblem(response, { status: 401, code: 'access.unauthenticated' })
    }
  })
})
