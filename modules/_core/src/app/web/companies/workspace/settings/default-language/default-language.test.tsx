// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}

import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { companyContextQueryKey } from '#app/use-cases/companies/_api/query-keys'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { homeOf } from '../../../../_shared/testing/_shared/home-of'
import { problem } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { openSettings } from '../settings.page.test-support'

configure({ asyncUtilTimeout: 5000 })

// Texts load through the real loader, unless a test makes those of a language wait.
const texts = vi.hoisted(() => ({
  gate: (_language: string): Promise<void> | undefined => undefined,
}))
vi.mock('#i18n/load-namespace', async (original) => {
  const real = await original<typeof import('#i18n/load-namespace')>()
  return {
    loadNamespace: async (request: { language: string; namespace: string }) => {
      await texts.gate(request.language)
      return real.loadNamespace(request)
    },
  }
})

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  texts.gate = () => undefined
})

function held() {
  let release = () => {}
  const promise = new Promise<undefined>((resolve) => {
    release = () => resolve(undefined)
  })

  return { promise, release }
}

// What must not happen has nothing to wait on that shows.
const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

const option = (name: string) => screen.findByRole('radio', { name })
const isMarked = async (name: string) =>
  (await option(name)).getAttribute('aria-checked') === 'true'
const failed = () => problem({ status: 500, code: 'api.unknown' })

describe('Empresa › Configuración: the default language', () => {
  it('@id:companies-303-7 is saved when it is chosen, and says so', async () => {
    const { sent } = openSettings()
    expect(await isMarked('Español')).toBe(true)

    await userEvent.click(await option('English'))

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(sent).toEqual([{ defaultLanguage: 'en' }])
    expect(await isMarked('English')).toBe(true)
  })

  it('@id:companies-303-8 whoever chose a language in their account keeps it', async () => {
    openSettings({ language: 'ca' })
    expect(await screen.findByText('Idioma per defecte')).toBeTruthy()

    await userEvent.click(await option('English'))

    expect(await screen.findByText('Idioma per defecte desat')).toBeTruthy()
    expect(document.documentElement.lang).toBe('ca')
  })

  it('@id:companies-303-7 whoever has none and changes it sees the app in it at once', async () => {
    openSettings({ language: null })

    await userEvent.click(await option('English'))

    expect(await screen.findByText('Default language saved')).toBeTruthy()
    expect(document.documentElement.lang).toBe('en')
  })

  it('@id:companies-303-7 whoever has none is not moved to another language while they work', async () => {
    const { company, queryClient, router } = openSettings({ language: null })
    await option('English')

    // Someone else changes it, the context is asked for again and the person goes to another page.
    company.defaultLanguage = 'en'
    await queryClient.invalidateQueries({ queryKey: companyContextQueryKey('northwind') })
    await waitFor(async () => expect(await isMarked('English')).toBe(true))
    await router.navigate({ to: '/c/$slug', params: { slug: 'northwind' } })

    expect(await homeOf('Northwind Logistics')).toBeTruthy()
    expect(document.documentElement.lang).toBe('es')
  })

  it('@id:companies-303-9 one that is not saved leaves the previous one marked, says so and is tried again', async () => {
    let fails = true
    openSettings({ patch: () => (fails ? failed() : undefined) })

    await userEvent.click(await option('English'))

    expect(await screen.findByText('No se ha podido guardar el idioma por defecto')).toBeTruthy()
    expect(await isMarked('Español')).toBe(true)
    fails = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar', hidden: true }))
    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(await isMarked('English')).toBe(true)
  })

  it('of two quick choices the last one stays', async () => {
    const first = held()
    const { sent, company } = openSettings({
      patch: ({ defaultLanguage }) => (defaultLanguage === 'en' ? first.promise : undefined),
    })

    await userEvent.click(await option('English'))
    await userEvent.click(await option('Català'))
    first.release()

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(sent).toEqual([{ defaultLanguage: 'en' }, { defaultLanguage: 'ca' }])
    expect(company.defaultLanguage).toBe('ca')
    expect(await isMarked('Català')).toBe(true)
  })

  it('@id:companies-303-7 saved once another company is open, that one keeps its language', async () => {
    const saving = held()
    const { company, router } = openSettings({ language: null, patch: () => saving.promise })

    await userEvent.click(await option('English'))
    await router.navigate({ to: '/c/$slug', params: { slug: 'sol-bakery' } })
    expect(await homeOf('Sol Bakery')).toBeTruthy()
    saving.release()
    await waitFor(() => expect(company.defaultLanguage).toBe('en'))
    await settle()

    expect(document.documentElement.lang).toBe('es')
  })

  it('@id:companies-303-7 another company opened while the texts load keeps its language', async () => {
    const loading = held()
    texts.gate = (language) => (language === 'ca' ? loading.promise : undefined)
    const { router } = openSettings({ language: null })

    await userEvent.click(await option('Català'))
    await waitFor(async () => expect(await isMarked('Català')).toBe(true))
    await router.navigate({ to: '/c/$slug', params: { slug: 'sol-bakery' } })
    expect(await homeOf('Sol Bakery')).toBeTruthy()
    loading.release()
    await settle()

    expect(document.documentElement.lang).toBe('es')
  })

  it('@id:companies-303-7 texts that arrive once a later choice is saved do not bring the earlier one back', async () => {
    const loading = held()
    texts.gate = (language) => (language === 'ca' ? loading.promise : undefined)
    openSettings({ language: null })

    await userEvent.click(await option('Català'))
    await waitFor(async () => expect(await isMarked('Català')).toBe(true))
    await userEvent.click(await option('English'))
    expect(await screen.findByText('Default language saved')).toBeTruthy()
    loading.release()
    await settle()

    expect(document.documentElement.lang).toBe('en')
    expect(screen.queryByText('Idioma per defecte desat')).toBeNull()
  })

  it('@id:companies-303-9 when the last of two quick choices fails, the app shows the one that was saved', async () => {
    const first = held()
    openSettings({
      language: null,
      patch: ({ defaultLanguage }) => (defaultLanguage === 'en' ? first.promise : failed()),
    })

    await userEvent.click(await option('English'))
    await userEvent.click(await option('Català'))
    first.release()

    expect(await screen.findByRole('button', { name: 'Retry', hidden: true })).toBeTruthy()
    expect(document.documentElement.lang).toBe('en')
    expect(await isMarked('English')).toBe(true)
  })
})
