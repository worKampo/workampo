import { type Browser, expect, type Page, test } from '@playwright/test'
import {
  enterCode,
  newEmail,
  signInWithCode,
  validCode,
} from '../../../../../../e2e/support/acceptance-support'
import { nameAccount, signedInAs } from '../company-history/company-history.test-support'
import { baseUrl, isStaging } from '../structure.test-support'
import { emailFor, invitationsOf, inviteByApi, linkOf } from './company-team.invite.test-support'
import { LOCAL_ONLY, northwindTree, openTeam, personRow } from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #412: from the link of an invitation to the company. The page fixture is who invites; the person invited has a
// browser of their own.

const JOINED = 'Ya estás en Northwind Logistics como Miembro en Almacén Norte.'

type Invited = { page: Page; browser: Browser; email?: string }

async function invited({ page, browser, email = emailFor('ana') }: Invited) {
  const { company, tree } = await northwindTree(page)
  const id = await inviteByApi(page, { company, unitId: tree.almacenNorte, email })
  const link = await linkOf(page, { company, id })
  if (!link) throw new Error('the invitation has no link')
  const context = await browser.newContext({
    ...baseUrl(),
    ignoreHTTPSErrors: true,
    locale: 'es-ES',
  })
  const theirs = await context.newPage()

  return { company, id, email, theirs, path: new URL(link).pathname }
}

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

const expectInside = (page: Page, slug: string) =>
  expect(page).toHaveURL(new RegExp(`/c/${slug}/?$`))

async function acceptWithCode(page: Page, email: string) {
  await press(page, 'Aceptar y continuar')
  await expect(page.getByText(email)).toBeVisible()
  await enterCode(page, await validCode(email))
}

test('@id:companies-412-1 @id:companies-412-11 someone with no account signs in with the code, gives their name and enters', async ({
  page,
  browser,
}) => {
  test.slow()
  const { company, email, theirs, path } = await invited({ page, browser })
  await theirs.goto(path)
  await expect(theirs.getByRole('heading', { level: 1 })).toHaveText('Northwind Logistics')
  await expect(theirs.getByRole('listitem')).toContainText('Sede Norte › Almacén Norte')

  await acceptWithCode(theirs, email)
  await expect(theirs.getByRole('heading', { name: 'Un último paso' })).toBeVisible()

  // Leaving here spends nothing: the link opens on the same step.
  await theirs.goto('about:blank')
  expect((await invitationsOf(page, company)).map((item) => item.email)).toEqual([email])
  await theirs.goto(path)
  await theirs.getByLabel('Tu nombre').fill('Ana Prado')
  await press(theirs, 'Entrar en Northwind Logistics')

  await expect(theirs.getByText(JOINED)).toBeVisible()
  await expectInside(theirs, company.slug)
  await openTeam(page, company.slug)
  await expect(personRow(page, 'Ana Prado')).toContainText('Miembro')
  expect(await invitationsOf(page, company)).toHaveLength(0)
  await page.goto(`/c/${company.slug}/history`)
  await expect(page.getByText('Aceptó la invitación').first()).toBeVisible()
})

test('@id:companies-412-2 @id:companies-412-16 someone with an account and a name enters right after the code; later, the link is spent', async ({
  page,
  browser,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const email = emailFor('ana')
  const { userId } = await signedInAs(email)
  await nameAccount(userId, 'Ana Prado')
  const { company, theirs, path } = await invited({ page, browser, email })
  await theirs.goto(path)

  await acceptWithCode(theirs, email)

  await expect(theirs.getByText(JOINED)).toBeVisible()
  await expectInside(theirs, company.slug)

  await theirs.goto(path)
  await expect(
    theirs.getByRole('heading', { name: 'Ya estás en Northwind Logistics' }),
  ).toBeVisible()
  await theirs.context().clearCookies()
  await theirs.goto(path)
  await expect(
    theirs.getByRole('heading', { name: 'Esta invitación ya no es válida' }),
  ).toBeVisible()
  await expect(theirs.getByText('Si ya la aceptaste, entra en worKampo.')).toBeVisible()
})

test('@id:companies-412-4 @id:companies-412-3 with another session the invitation is for another email, and «Entrar con…» leads to accepting it', async ({
  page,
  browser,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, email, theirs, path } = await invited({ page, browser })
  const { userId } = await signedInAs(email)
  await nameAccount(userId, 'Ana Prado')
  await signInWithCode(theirs, newEmail())
  await theirs.goto(path)
  await expect(
    theirs.getByRole('heading', { name: 'Esta invitación es para otro email' }),
  ).toBeVisible()

  // A long email makes its button grow on a phone: it is never cut.
  await theirs.setViewportSize({ width: 390, height: 844 })
  const stay = theirs.getByRole('link', { name: /^Seguir como/ })
  expect(await stay.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true)

  await press(theirs, `Entrar con ${email}`)

  await expect(theirs).toHaveURL(/\/login$/)
  await expect(theirs.getByRole('textbox')).toHaveValue(email)
  await press(theirs, 'Continuar')
  await expect(theirs.getByText(email)).toBeVisible()
  await enterCode(theirs, await validCode(email))
  await press(theirs, 'Aceptar invitación')

  await expect(theirs.getByText(JOINED)).toBeVisible()
  await expectInside(theirs, company.slug)
})

test('@id:companies-412-6 @id:companies-412-7 @id:companies-412-8 a cancelled link and one cut short say so, and the page is never kept', async ({
  page,
  browser,
}) => {
  const { company, id, theirs, path } = await invited({ page, browser })
  const cancelled = await page.request.post(`/api/t/${company.slug}/invitations/${id}/cancel`, {
    data: {},
  })
  expect(cancelled.status()).toBe(204)

  const response = await theirs.goto(path)

  expect(response?.headers()).toMatchObject({
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
  })
  await expect(
    theirs.getByRole('heading', { name: 'Esta invitación ya no es válida' }),
  ).toBeVisible()
  await theirs.goto(path.slice(0, -5))
  await expect(theirs.getByRole('heading', { name: 'Este enlace no funciona' })).toBeVisible()
  await expect(theirs.getByText('Northwind')).toHaveCount(0)
})
