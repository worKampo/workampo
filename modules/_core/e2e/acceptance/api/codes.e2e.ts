import { type APIRequestContext, expect, request, test } from '@playwright/test'
import { FAKE_VALID_CODE, newEmail } from '../../../../../e2e/support/acceptance-support'

// Ticket #455: the code («Código» on screen, `altKey` in the API) of an account and of a company:
// three consonants without vowels, a hyphen and four digits, which never changes.
const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

const random = () => crypto.randomUUID().slice(0, 8)

type Me = { id: string; altKey: string | null }

async function signedIn(email = newEmail()) {
  const api = await request.newContext({ ...baseUrl(), ignoreHTTPSErrors: true })
  const response = await api.post('/api/sessions', { data: { email, code: FAKE_VALID_CODE } })
  expect(response.status()).toBe(201)

  return api
}

async function me(api: APIRequestContext) {
  const response = await api.get('/api/me')
  expect(response.status()).toBe(200)

  return (await response.json()) as Me
}

type Created = { id: string; slug: string; name: string; url: string; altKey: unknown }

async function createCompany(api: APIRequestContext, key = crypto.randomUUID()) {
  const slug = `e2e-northwind-${random()}`
  const data = { name: `E2E ${slug}`, slug, defaultLanguage: 'es', userName: 'E2E' }
  const response = await api.post('/api/companies', { headers: { 'Idempotency-Key': key }, data })
  expect(response.status()).toBe(201)

  return { data, key, company: (await response.json()) as Created }
}

test('@id:access-455-1 a new account has a code of three consonants, a hyphen and four digits in /api/me', async () => {
  const api = await signedIn()

  expect((await me(api)).altKey).toMatch(ALT_KEY)
})

test('@id:access-455-2 signing in again and changing the language keep the code', async () => {
  const email = newEmail()
  const first = await signedIn(email)
  const { id, altKey } = await me(first)

  const changed = await first.patch('/api/me', { data: { language: 'es' } })
  expect(changed.status()).toBe(200)
  expect(((await changed.json()) as Me).altKey).toBe(altKey)
  const again = await me(await signedIn(email))

  expect(altKey).toMatch(ALT_KEY)
  expect(again).toMatchObject({ id, altKey })
})

test('@id:companies-455-1 a new company answers its own code when created, not the code of another company', async () => {
  const api = await signedIn()

  const first = (await createCompany(api)).company
  const second = (await createCompany(api)).company

  expect(first.altKey).toMatch(ALT_KEY)
  expect(second.altKey).toMatch(ALT_KEY)
  expect(first.altKey).not.toBe(second.altKey)
  expect([first.altKey, second.altKey]).not.toContain((await me(api)).altKey)
})

test('@id:companies-455-1 repeating the creation answers the same company with the same code', async () => {
  const api = await signedIn()
  const { data, key, company } = await createCompany(api)

  const again = await api.post('/api/companies', { headers: { 'Idempotency-Key': key }, data })

  expect(again.status()).toBe(201)
  expect(company.altKey).toMatch(ALT_KEY)
  expect(await again.json()).toEqual(company)
})

function baseUrl() {
  const { baseURL } = test.info().project.use
  return baseURL ? { baseURL } : {}
}
