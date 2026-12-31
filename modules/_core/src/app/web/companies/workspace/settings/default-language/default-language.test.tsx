// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { companyContextQueryKey } from '#app/use-cases/companies/_api/query-keys'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { openSettings } from '../settings.page.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const option = (name: string) => screen.findByRole('radio', { name })
const isMarked = async (name: string) =>
  (await option(name)).getAttribute('aria-checked') === 'true'
const failed = () => problem({ status: 500, code: 'api.unknown' })

describe('Empresa › Ajustes: the default language', () => {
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

    expect(await screen.findByText('Bienvenido a Northwind Logistics')).toBeTruthy()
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
    let release = () => {}
    const first = new Promise<undefined>((resolve) => {
      release = () => resolve(undefined)
    })
    const { sent, company } = openSettings({
      patch: ({ defaultLanguage }) => (defaultLanguage === 'en' ? first : undefined),
    })

    await userEvent.click(await option('English'))
    await userEvent.click(await option('Català'))
    release()

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(sent).toEqual([{ defaultLanguage: 'en' }, { defaultLanguage: 'ca' }])
    expect(company.defaultLanguage).toBe('ca')
    expect(await isMarked('Català')).toBe(true)
  })
})
