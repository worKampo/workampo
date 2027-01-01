import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { APP_NAME } from '@workampo/i18n'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { homeOf } from '../../_shared/testing/_shared/home-of'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  companiesApi,
  createButton,
  describedBy,
  gate,
  isPost,
  nameField,
  slugField,
  typeSlug,
} from './creation.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('the polished creation screen', () => {
  it('@id:companies-166-1 explains what a company is above the form', async () => {
    renderApp({ path: '/home', answer: companiesApi({ name: 'Ana' }) })

    await nameField()
    const intro = screen.getByText(
      new RegExp(`^Una empresa es el espacio de tu equipo en ${APP_NAME}`),
    )
    expect(intro.textContent).toBe(
      `Una empresa es el espacio de tu equipo en ${APP_NAME}, con su propia dirección. Serás su propietario y más adelante podrás invitar a tu equipo.`,
    )
    const form = document.querySelector('form')
    expect(form?.contains(intro)).toBe(false)
    expect(
      form && intro.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('@id:companies-328-1 the URL field holds only the slug, with no prefix in front', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })

    await nameField()
    const hint = screen.getByText(
      'Minúsculas, números y guiones; algunos nombres están reservados.',
    )
    expect(screen.queryByText('…/c/')).toBeNull()
    // Only the label comes before the input: no group around it holds a prefix.
    expect(slugField().previousElementSibling?.tagName).toBe('LABEL')
    expect(slugField().getAttribute('aria-invalid')).toBeNull()
    expect(describedBy(slugField())).toContain(hint.id)

    await typeSlug('northwind')
    expect((slugField() as HTMLInputElement).value).toBe('northwind')
  })

  it('@id:companies-328-2 the address below follows what I type', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })

    await nameField()
    const hint = screen.getByText(
      'Minúsculas, números y guiones; algunos nombres están reservados.',
    )

    await typeSlug('northwind')
    const address = await screen.findByText(
      (_, element) => element?.tagName === 'P' && element.textContent === 'app.test/c/northwind',
    )
    expect(address.getAttribute('dir')).toBe('ltr')
    expect(address.querySelector('strong')?.textContent).toBe('northwind')
    expect(describedBy(slugField())).toContain(address.id)
    expect(
      slugField().compareDocumentPosition(address) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    await typeSlug('northwind-sur')
    await waitFor(() => expect(address.querySelector('strong')?.textContent).toBe('northwind-sur'))

    await typeSlug('ab')
    await waitFor(() => expect(slugField().getAttribute('aria-invalid')).toBe('true'))
    expect(hint.isConnected).toBe(true)
  })

  it('@id:companies-328-2 the address line is there on the first render, with the slug still empty', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })

    await nameField()

    // Read at once, not awaited: the route's loader had it before the form rendered.
    const address = screen.getByText(
      (_, element) => element?.tagName === 'P' && element.textContent === 'app.test/c/',
    )
    expect(address.querySelector('strong')?.textContent).toBe('')
  })

  it('@id:companies-328-2 without the address the form still opens, with no line, and does not read it again', async () => {
    const answer = companiesApi({ name: 'Ana' })
    let reads = 0
    renderApp({
      path: '/companies/new',
      answer: (request) => {
        if (new URL(request.url).pathname !== '/api/companies/address') return answer(request)
        reads += 1
        // The first read fails; a second one would work and make the line jump in.
        return reads === 1 ? problem({ status: 500, code: 'api.internal' }) : answer(request)
      },
    })

    await nameField()
    await typeSlug('northwind')
    await screen.findByText(/^Disponible/)

    expect(reads).toBe(1)
    expect(
      screen.queryByText((_, element) => element?.textContent === 'app.test/c/northwind'),
    ).toBeNull()
  })

  it('@id:companies-166-3 a free URL shows "Disponible" as the positive state', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana' }) })

    await userEvent.type(await nameField(), 'Clínica Norte')

    const available = await screen.findByText(/^Disponible/)
    expect(available.closest('[class*="text-pos"]')).not.toBeNull()
    const status = document.getElementById(describedBy(slugField())[0] ?? '')
    expect(status?.textContent).toMatch(/^Disponible/)
  })

  it('@id:companies-166-4 while creating, the button keeps the focus and says "Creando…"', async () => {
    const hold = gate()
    const api = companiesApi({ name: 'Ana' })
    renderApp({
      path: '/companies/new',
      answer: async (request) => {
        if (isPost(request)) await hold.opened
        return api(request)
      },
    })
    await userEvent.type(await nameField(), 'Northwind Logistics')
    await screen.findByText(/^Disponible/)

    await userEvent.click(createButton())

    const busy = await screen.findByRole('button', { name: 'Creando…' })
    expect(document.activeElement).toBe(busy)
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect(busy.getAttribute('aria-disabled')).toBe('true')
    expect(busy.hasAttribute('disabled')).toBe(false)
    hold.open()
    expect(await homeOf('Northwind Logistics')).toBeTruthy()
  }, 10_000)

  it('@id:companies-166-5 a server rejection shows a negative banner first in the form, focused, gone on the next submit', async () => {
    let calls = 0
    const second = gate()
    const api = companiesApi({ name: 'Ana' })
    renderApp({
      path: '/companies/new',
      answer: async (request) => {
        if (isPost(request) && ++calls === 1) return problem({ status: 500, code: 'internal' })
        if (isPost(request)) await second.opened
        return api(request)
      },
    })
    await userEvent.type(await nameField(), 'Northwind Logistics')
    await screen.findByText(/^Disponible/)

    await userEvent.click(createButton())

    const banner = await screen.findByRole('alert')
    expect(document.querySelector('form')?.firstElementChild).toBe(banner)
    expect(banner.tabIndex).toBe(-1)
    await waitFor(() => expect(document.activeElement).toBe(banner))

    await userEvent.click(createButton())

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    second.open()
  }, 10_000)

  it('@id:companies-166-5 a failed availability check shows the banner without moving focus', async () => {
    const api = companiesApi({ name: 'Ana' })
    renderApp({
      path: '/companies/new',
      answer: (request) =>
        new URL(request.url).pathname === '/api/companies/availability'
          ? problem({ status: 500, code: 'internal' })
          : api(request),
    })
    const name = await nameField()

    await userEvent.type(name, 'Northwind Logistics')

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(document.activeElement).toBe(name)
  }, 10_000)

  it('@id:companies-166-5 a URL taken while sending shows at its field and takes focus, with no banner', async () => {
    renderApp({
      path: '/companies/new',
      answer: companiesApi({
        name: 'Ana',
        create: () => problem({ status: 409, code: 'companies.slug_taken' }),
      }),
    })
    await userEvent.type(await nameField(), 'Sol')
    await screen.findByText(/^Disponible/)

    await userEvent.click(createButton())

    expect(await screen.findByText(/^No disponible/)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(slugField()))
    expect(screen.queryByRole('alert')).toBeNull()
  }, 10_000)

  it('@id:companies-90-8 every field is required, and the URL and name carry their input limits', async () => {
    renderApp({ path: '/companies/new', answer: companiesApi({ name: null }) })

    const name = await nameField()
    const slug = slugField()
    for (const field of [name, slug, screen.getByLabelText('Tu nombre')]) {
      expect(field.hasAttribute('required'), field.id).toBe(true)
      expect(field.getAttribute('aria-required'), field.id).toBe('true')
    }
    expect(slug.getAttribute('spellcheck')).toBe('false')
    expect(slug.getAttribute('autocapitalize')).toBe('none')
    expect(slug.getAttribute('autocorrect')).toBe('off')
    expect(slug.getAttribute('autocomplete')).toBe('off')
    expect(slug.getAttribute('maxlength')).toBe('40')
    expect(name.getAttribute('maxlength')).toBe('80')
  })
})
