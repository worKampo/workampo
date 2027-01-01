// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}

import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { openSettings } from './settings.page.test-support'

// Ticket #548: two people with Configuración open at once.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const NOTICE =
  'Alguien lo ha cambiado mientras editabas y ahora ves lo suyo. Tu cambio no se ha guardado: si lo quieres, elígelo otra vez.'

// Configuración over an API that keeps both versions as the real one: the name has its own, and the rest theirs.
// `someone` changes a datum as another person would, without this page knowing.
function openVersioned({
  language = 'es',
  other,
}: Pick<NonNullable<Parameters<typeof openSettings>[0]>, 'language' | 'other'> = {}) {
  const versions = { version: 1, configVersion: 1 }
  const answers: number[] = []
  const write = (change: Record<string, unknown>) => {
    const key = 'name' in change ? 'version' : 'configVersion'
    versions[key]++
    Object.assign(page.company, change, versions)

    return { ...change, [key]: versions[key] }
  }
  const page = openSettings({
    language,
    ...(other && { other }),
    patch: ({ version, ...change }) => {
      const key = 'name' in change ? 'version' : 'configVersion'
      const held: Record<string, unknown> = page.company
      // The value it already has writes nothing, whatever the version.
      if (Object.entries(change).every(([datum, value]) => held[datum] === value)) {
        answers.push(200)
        return Response.json({ ...change, [key]: versions[key] })
      }
      const isStale = version !== versions[key]
      answers.push(isStale ? 409 : 200)

      return isStale
        ? problem({ status: 409, code: 'companies.stale_version' })
        : Response.json(write(change))
    },
  })
  Object.assign(page.company, versions)

  return { ...page, answers, someone: write }
}

const option = (name: string) => screen.findByRole('radio', { name })
const isMarked = async (name: string) =>
  (await option(name)).getAttribute('aria-checked') === 'true'
const nameField = () =>
  screen.findByRole<HTMLInputElement>('textbox', { name: 'Nombre de la empresa' })

async function write(text: string) {
  const field = await nameField()
  await userEvent.clear(field)
  await userEvent.type(field, text)
}

describe('Empresa › Configuración: two people at once', () => {
  it('@id:companies-548-7 the same language: theirs is marked with the notice, mine is not saved and choosing again is', async () => {
    const { someone, company, answers } = openVersioned()
    await option('English')
    someone({ defaultLanguage: 'en' })

    await userEvent.click(await option('Català'))

    const notice = await screen.findByText(NOTICE)
    expect(notice.getAttribute('aria-live')).toBe('polite')
    expect(await isMarked('English')).toBe(true)
    expect(company.defaultLanguage).toBe('en')
    expect(screen.queryByText('No se ha podido guardar el idioma por defecto')).toBeNull()
    expect(screen.queryByText('Idioma por defecto guardado')).toBeNull()

    await userEvent.click(await option('Català'))

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(company.defaultLanguage).toBe('ca')
    expect(answers).toEqual([409, 200])
  })

  it('@id:companies-548-7 whoever has no language of their own is not moved to the one someone else chose', async () => {
    const { someone } = openVersioned({ language: null })
    await option('English')
    someone({ defaultLanguage: 'en' })

    await userEvent.click(await option('Català'))

    expect(await screen.findByText(NOTICE)).toBeTruthy()
    expect(document.documentElement.lang).toBe('es')
  })

  it('@id:companies-548-8 someone changes the language and I the name: both are saved, with no notice', async () => {
    const { someone, company, answers } = openVersioned()
    await nameField()
    someone({ defaultLanguage: 'ca' })

    await write('Northwind Group{Enter}')

    expect(await screen.findByText('Nombre guardado')).toBeTruthy()
    expect(company).toMatchObject({ name: 'Northwind Group', defaultLanguage: 'ca' })
    expect(answers).toEqual([200])
  })

  it('@id:companies-548-8 someone changes the time zone and I the language: it goes again by itself', async () => {
    const { someone, company, answers } = openVersioned()
    await option('English')
    someone({ timeZone: 'Atlantic/Canary' })

    await userEvent.click(await option('English'))

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(company).toMatchObject({ timeZone: 'Atlantic/Canary', defaultLanguage: 'en' })
    expect(answers).toEqual([409, 200])
  })

  it('@id:companies-548-8 both choose the same language: saved, with no notice and nothing written twice', async () => {
    const { someone, company, answers } = openVersioned()
    await option('English')
    someone({ defaultLanguage: 'en' })

    await userEvent.click(await option('English'))

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(company).toMatchObject({ defaultLanguage: 'en', configVersion: 2 })
    expect(answers).toEqual([200])
  })

  it('@id:companies-548-7 the same zone as someone who also changed the language: their language is not overwritten', async () => {
    // From the first change to the second, the page cannot read the company again: it still shows the language from before.
    let changes = 0
    const { someone, company } = openVersioned({
      other: (request) => {
        if (request.method === 'PATCH') changes++

        return changes === 1 && request.method === 'GET'
          ? problem({ status: 500, code: 'api.internal' })
          : undefined
      },
    })
    const zone = await screen.findByRole('combobox', { name: 'Zona horaria' })
    someone({ defaultLanguage: 'ca' })
    someone({ timeZone: 'Atlantic/Canary' })
    await userEvent.selectOptions(zone, 'Atlantic/Canary')
    await screen.findByText('Zona horaria guardada')

    await userEvent.click(await option('English'))

    expect(await screen.findByText(NOTICE)).toBeTruthy()
    expect(await isMarked('Català')).toBe(true)
    expect(company.defaultLanguage).toBe('ca')
  })

  it('@id:companies-548-8 my own quick choices do not meet each other', async () => {
    const { company, answers } = openVersioned()

    await userEvent.click(await option('English'))
    await userEvent.click(await option('Català'))
    await userEvent.click(await option('English'))

    expect(await screen.findByText('Idioma por defecto guardado')).toBeTruthy()
    await waitFor(() => expect(answers).toEqual([200, 200, 200]))
    expect(company.defaultLanguage).toBe('en')
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('@id:companies-548-7 the same name: the field asks, and mine is saved only if I say so', async () => {
    const { someone, company } = openVersioned()
    await nameField()
    someone({ name: 'Contoso' })

    await write('Northwind Group{Enter}')

    expect(await screen.findByText(/Contoso/, { selector: '[aria-live]' })).toBeTruthy()
    expect((await nameField()).value).toBe('Northwind Group')
    expect(company.name).toBe('Contoso')

    await userEvent.type(await nameField(), '{Enter}')

    expect(await screen.findByText('Nombre guardado')).toBeTruthy()
    expect(company.name).toBe('Northwind Group')
  })
})
