// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { recordsApi } from '../history/history.page.test-support'
import { teamApi } from '../team/team.page.test-support'
import { HOME } from '../workspace.route.test-support'

// Ticket #718: a page's texts come with its code and its data, not once it starts to draw.

const texts = vi.hoisted(() => ({ asked: new Set<string>(), failing: false }))
vi.mock('#i18n/load-namespace', async (original) => {
  const real = await original<typeof import('#i18n/load-namespace')>()
  return {
    loadNamespace: (request: { language: string; namespace: string }) => {
      texts.asked.add(request.namespace)
      return texts.failing ? Promise.reject(new Error('offline')) : real.loadNamespace(request)
    },
  }
})

configure({ asyncUtilTimeout: 5000 })

warmAppBeforeAll()

// Every test starts with no texts but the common ones, as a first visit does.
beforeEach(async () => {
  texts.failing = false
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const team = teamApi()
const history = recordsApi({ items: [] })
const pages = [
  { path: 'structure', name: 'Estructura', answer: team },
  { path: 'team', name: 'Equipo', answer: team },
  { path: 'history', name: 'Historial', answer: history },
]

async function openHome(answer: (request: Request) => Response | Promise<Response>) {
  const { router } = renderApp({ path: '/c/northwind', answer })
  await screen.findByText(HOME)
  texts.asked.clear()

  return { router, open: (path: string) => void router.navigate({ href: `/c/northwind/${path}` }) }
}

describe('the texts of a page', () => {
  for (const { path, name, answer } of pages)
    it(`@id:companies-718-1 ${name} asks for all of them while its data is on its way, and for none as it draws`, async () => {
      let arrive = () => {}
      const held = new Promise<void>((resolve) => {
        arrive = resolve
      })
      const { router, open } = await openHome(async (request) => {
        if (/\/(units|members|history|views)/.test(new URL(request.url).pathname)) await held

        return answer(request)
      })

      open(path)
      await waitFor(() => expect(texts.asked.size).toBeGreaterThan(0))
      const first = [...texts.asked]
      arrive()

      expect(await screen.findByRole('heading', { level: 1, name })).toBeTruthy()
      await waitFor(() => expect(router.state.status).toBe('idle'))
      expect([...texts.asked]).toEqual(first)
    })

  it('@id:companies-718-2 a page whose texts do not arrive opens all the same', async () => {
    const { open } = await openHome(team)
    texts.failing = true

    open('team')

    expect(await screen.findByText('Lucía')).toBeTruthy()
  })
})
