// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { teamApi } from '../team/team.page.test-support'
import { HOME } from '../workspace.route.test-support'

// Ticket #718: the skeleton is only a wait, so a company opens without it. Apart from the other tests of the wait:
// here its code never loads.
vi.mock('../../../_shared/router/page-loading/page-loading', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

configure({ asyncUtilTimeout: 5000 })

warmAppBeforeAll()

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

it('@id:companies-718-12 a skeleton that does not load leaves the menu and the pages working', async () => {
  let arrive = () => {}
  const held = new Promise<void>((resolve) => {
    arrive = resolve
  })
  const answer = teamApi()
  const { router } = renderApp({
    path: '/c/northwind',
    answer: async (request) => {
      if (new URL(request.url).pathname.endsWith('/members')) await held

      return answer(request)
    },
  })
  await screen.findByText(HOME)
  const menu = screen.getAllByRole('navigation')[0]

  void router.navigate({ href: '/c/northwind/team' })
  // Past the 300 ms, when the skeleton would be there.
  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(screen.getAllByRole('navigation')[0]).toBe(menu)
  arrive()

  expect(await screen.findByText('Lucía')).toBeTruthy()
  expect(screen.getAllByRole('navigation')[0]).toBe(menu)
})
