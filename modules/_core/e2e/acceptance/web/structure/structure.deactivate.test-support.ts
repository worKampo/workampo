import { type APIRequestContext, type Browser, expect } from '@playwright/test'
import { signInWithCode } from '../../../../../../e2e/support/acceptance-support'
import { baseUrl } from '../structure.test-support'

// Ticket #73: what the deactivation scenarios do besides the screen: the API calls that leave a company in the
// state they start from, and a second person signed in at the same time.

// A unit and every unit inside it deactivated, through the API as an owner or administrator does.
export async function deactivateBranch(
  api: APIRequestContext,
  target: { slug: string; id: string },
) {
  const preview = await api.get(`/api/t/${target.slug}/units/${target.id}/deactivate-preview`)
  expect(preview.status()).toBe(200)
  const { previewMark } = (await preview.json()) as { previewMark: string }
  const response = await api.post(`/api/t/${target.slug}/units/${target.id}/deactivate`, {
    data: { previewMark },
  })
  expect(response.status()).toBe(200)
}

// A unit moved through the API as an owner does, with the mark of its own preview.
export async function moveUnit(
  api: APIRequestContext,
  target: { slug: string; id: string; parentId: string },
) {
  const preview = await api.get(
    `/api/t/${target.slug}/units/${target.id}/move-preview?parentId=${target.parentId}`,
  )
  expect(preview.status()).toBe(200)
  const { previewMark } = (await preview.json()) as { previewMark: string }
  const response = await api.post(`/api/t/${target.slug}/units/${target.id}/move`, {
    data: { parentId: target.parentId, previewMark },
  })
  expect(response.status()).toBe(200)
}

export async function reactivateUnit(api: APIRequestContext, target: { slug: string; id: string }) {
  const response = await api.post(`/api/t/${target.slug}/units/${target.id}/reactivate`, {
    data: {},
  })
  expect(response.status()).toBe(200)
}

// Another person at the same time: their own browser, signed in with their email.
export async function signedInAs(browser: Browser, email: string) {
  const context = await browser.newContext({
    ...baseUrl(),
    ignoreHTTPSErrors: true,
    locale: 'es-ES',
  })
  const page = await context.newPage()
  await signInWithCode(page, email)

  return { page, context }
}
