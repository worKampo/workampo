import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { mediumDate } from '../../_shared/short-date/short-date'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  ANA,
  button,
  cardText,
  companyTitle,
  heading,
  inDays,
  invitationApi,
  NAMELESS,
  openInvitation,
  SEVERAL,
  SOMEONE_ELSE,
} from './invitations.route.test-support'

// Ticket #412: what the page of a link says in each case.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

// Less than a day left, so with the time; with the year when tomorrow is in another one.
const EXPIRES_TOMORROW = /^Caduca mañana, \d+ \p{L}+( \d{4})?, \d{2}:\d{2}$/u

const languageGroup = () => screen.queryByRole('radiogroup', { name: 'Idioma' })

describe('the page of an invitation', () => {
  it('@id:companies-412-1 without a session says who invites whom, the access and until when', async () => {
    const expiresAt = inDays(6)
    openInvitation(invitationApi({ link: { expiresAt: expiresAt.toISOString() } }))

    await companyTitle()

    const text = cardText()
    expect(text).toContain(
      'Lucía Ortega ha invitado a ana@northwind.example a unirse con este acceso:',
    )
    const row = within(screen.getByRole('list')).getByRole('listitem')
    expect(row.textContent).toContain('Sede Norte › Almacén Norte')
    expect(row.querySelector('strong')?.textContent).toBe('Almacén Norte')
    expect(row.textContent).toContain('Miembro')
    expect(text).toContain(`La invitación caduca el ${mediumDate(expiresAt, 'es')}.`)
    expect(await button('Aceptar y continuar')).toBeTruthy()
    expect(languageGroup()).toBeTruthy()
    expect(document.title).toBe('Invitación · worKampo')
  })

  it('several accesses are the same list with more rows, and one to all of it is «Toda la empresa»', async () => {
    openInvitation(invitationApi({ link: { accesses: SEVERAL } }))

    await companyTitle()

    expect(cardText()).toContain('a unirse con estos accesos:')
    const rows = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[1]?.textContent).toContain('Toda la empresa')
    expect(rows[1]?.textContent).toContain('Lector')
  })

  it('in its last two days a badge says when it expires, not the text', async () => {
    openInvitation(invitationApi({ link: { expiresAt: inDays(1).toISOString() } }))

    await companyTitle()

    expect(screen.getByText(EXPIRES_TOMORROW)).toBeTruthy()
    expect(cardText()).not.toContain('La invitación caduca el')
  })

  it('the last step, the name, says until when too', async () => {
    const expiresAt = inDays(6)
    openInvitation(invitationApi({ me: NAMELESS, link: { expiresAt: expiresAt.toISOString() } }))
    await heading('Un último paso')
    expect(cardText()).toContain(`La invitación caduca el ${mediumDate(expiresAt, 'es')}.`)
    cleanup()

    openInvitation(invitationApi({ me: NAMELESS, link: { expiresAt: inDays(1).toISOString() } }))
    await heading('Un último paso')
    expect(screen.getByText(EXPIRES_TOMORROW)).toBeTruthy()
    expect(cardText()).not.toContain('La invitación caduca el')
  })

  it('with a session it says until when too, and in its last two days with the badge', async () => {
    const expiresAt = inDays(6)
    openInvitation(invitationApi({ me: ANA, link: { expiresAt: expiresAt.toISOString() } }))
    await button('Aceptar invitación')
    expect(cardText()).toContain(`La invitación caduca el ${mediumDate(expiresAt, 'es')}.`)
    cleanup()

    openInvitation(invitationApi({ me: ANA, link: { expiresAt: inDays(1).toISOString() } }))
    await button('Aceptar invitación')
    expect(screen.getByText(EXPIRES_TOMORROW)).toBeTruthy()
    expect(cardText()).not.toContain('La invitación caduca el')
  })

  it('@id:companies-412-3 with the session of the person invited it asks only to accept', async () => {
    const api = invitationApi({ me: ANA })
    openInvitation(api)

    expect(await button('Aceptar invitación')).toBeTruthy()

    expect(cardText()).toContain('Lucía Ortega te ha invitado a unirte con este acceso:')
    expect(cardText()).toContain(
      'Entras con ana@northwind.example. Northwind Logistics se añade a tus empresas.',
    )
    expect(languageGroup()).toBeNull()
    expect(await screen.findByRole('button', { name: /ana@northwind\.example/ })).toBeTruthy()
    // @id:companies-412-14: opening accepts nothing.
    expect(api.accepted()).toBe(0)
  })

  it('@id:companies-412-4 with another session it is for another email', async () => {
    const api = invitationApi({ me: SOMEONE_ELSE })
    openInvitation(api)

    await heading('Esta invitación es para otro email')

    expect(cardText()).toContain(
      'Lucía Ortega ha invitado a ana@northwind.example, pero has entrado como ana.garcia@example.com.',
    )
    expect(cardText()).toContain('pide a Lucía Ortega que te invite con él')
    const stay = screen.getByRole('link', { name: 'Seguir como ana.garcia@example.com' })
    expect(stay.getAttribute('href')).toBe('/companies')
    expect(api.accepted()).toBe(0)
  })

  it('@id:companies-412-5 a member sees they are already in, with the way to the company', async () => {
    const url = `${window.location.origin}/c/northwind/`
    openInvitation(
      invitationApi({
        me: ANA,
        link: { state: 'member', companyName: 'Northwind Logistics', url },
      }),
    )

    await heading('Ya estás en Northwind Logistics')

    expect(cardText()).toContain('Ya formas parte de esta empresa con ana@northwind.example')
    const go = screen.getByRole('link', { name: 'Ir a Northwind Logistics' })
    expect(go.getAttribute('href')).toBe(url)
  })

  it('@id:companies-412-12 an expired one names who invited, with no way to write to them', async () => {
    const link = {
      state: 'expired',
      companyName: 'Northwind Logistics',
      invitedBy: 'Lucía Ortega',
      expiresAt: '2026-12-14T10:00:00.000Z',
    }
    openInvitation(invitationApi({ link }))

    await heading('Esta invitación ha caducado')

    expect(cardText()).toContain(
      'La invitación de Lucía Ortega a Northwind Logistics caducó el 14 dic 2026.',
    )
    expect(cardText()).toContain('Pide a Lucía Ortega un enlace nuevo: lo crea desde Equipo.')
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull()
  })

  it('@id:companies-412-13 when who invited has left, the company takes their place', async () => {
    const api = invitationApi({ link: { invitedBy: null } })
    openInvitation(api)
    await companyTitle()
    expect(cardText()).toContain('Northwind Logistics ha invitado a ana@northwind.example')
    cleanup()

    api.change({
      state: 'expired',
      companyName: 'Northwind Logistics',
      invitedBy: null,
      expiresAt: '2026-12-14T10:00:00.000Z',
    })
    openInvitation(api)
    await heading('Esta invitación ha caducado')

    expect(cardText()).toContain('La invitación a Northwind Logistics caducó el 14 dic 2026.')
    expect(cardText()).toContain('Pide a Northwind Logistics un enlace nuevo')
  })

  it('@id:companies-412-16 one that is no longer valid tells the three causes and leads to sign in', async () => {
    openInvitation(invitationApi({ link: { state: 'invalid' } }))

    await heading('Esta invitación ya no es válida')

    expect(cardText()).toContain('Se canceló o se cambió por un enlace nuevo.')
    expect(cardText()).toContain('Si ya la aceptaste, entra en worKampo.')
    const enter = screen.getByRole('link', { name: 'Entrar en worKampo' })
    expect(enter.getAttribute('href')).toBe('/home')
    expect(cardText()).not.toContain('Northwind')
  })

  it('@id:companies-412-7 a link that does not work names no company', async () => {
    openInvitation(invitationApi({ link: { state: 'broken' } }))

    await heading('Este enlace no funciona')

    expect(cardText()).toContain('Puede que esté incompleto o mal copiado.')
    expect(cardText()).not.toContain('Northwind')
  })

  it('@id:companies-412-7 one cut at the start, or with a slash in it, is a link too', async () => {
    const api = invitationApi({ link: { state: 'broken' } })
    openInvitation(api, { path: '/invite/' })
    await heading('Este enlace no funciona')
    cleanup()

    openInvitation(api, { path: '/invite/a/b' })
    await heading('Este enlace no funciona')

    const asked = api.calls.filter(({ path }) => path === 'POST /api/invitations/open')
    expect(asked.map(({ body }) => body)).toEqual([{ token: '' }, { token: 'a/b' }])
  })

  it('names written by the company are text, never HTML', async () => {
    const markup = '<img src=x onerror=alert(1)>'
    openInvitation(
      invitationApi({
        link: {
          companyName: markup,
          invitedBy: '<strong>Eva</strong>',
          accesses: [{ roleKey: 'member', unitNames: [markup] }],
        },
      }),
    )

    await waitFor(() => expect(cardText()).toContain('<strong>Eva</strong> ha invitado a'))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(markup)
    expect(document.querySelector('[data-slot="card"] img')).toBeNull()
  })
})
