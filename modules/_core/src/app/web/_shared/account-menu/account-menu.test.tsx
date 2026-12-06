import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../i18n/i18n'
import { AccountMenu } from './account-menu'

const me = vi.hoisted(() => ({
  value: { id: 'u1', email: 'ana@example.com', name: 'Ana' as string | null },
  loading: false,
}))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ getQueryData: vi.fn() }) }))
vi.mock('#app/use-cases/_shared/api-client-context', () => ({ useApiClient: () => ({}) }))
vi.mock('#app/use-cases/access/me.hook', () => ({
  meQueryOptions: () => ({ queryKey: ['me'] }),
  useMe: () => ({ data: me.loading ? undefined : me.value }),
}))
vi.mock('#app/use-cases/access/session/update-me/update-me.hook', () => ({
  useUpdateMe: () => ({ mutateAsync: vi.fn() }),
}))
vi.mock('../toast/toast', () => ({ useToast: () => vi.fn() }))
vi.mock('../theme/theme.hook', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }))

beforeAll(async () => {
  await initI18n(['es-ES'])
})
configure({ asyncUtilTimeout: 5000 })
afterEach(cleanup)

const signOut = { isPending: false, mutate: vi.fn() } as never

// `bar` is the card screens' top bar (ticket 280, round 6): the trigger is the avatar alone and the menu opens downwards.
// Spread so these compile before the prop exists.
const inBar = { bar: true }

async function openMenu(props: object) {
  render(<AccountMenu signOut={signOut} {...props} />)
  await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com|Ana/ }))
  return screen.findByRole('menu')
}

describe('the account menu', () => {
  it('@id:companies-280-1 in the top bar it opens downwards, with email, language, theme and sign-out but no «Mi cuenta»', async () => {
    me.value = { ...me.value, name: 'Ana' }
    const menu = await openMenu(inBar)

    expect(menu.getAttribute('data-side')).toBe('bottom')
    expect(menu.getAttribute('data-align')).toBe('end')
    expect(within(menu).getByText('ana@example.com')).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Idioma' })).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Tema' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })).toBeTruthy()
    expect(within(menu).queryByText(/Mi cuenta/)).toBeNull()
  })

  it('@id:companies-280-1 in the top bar the trigger is the avatar alone: a round 36 px button (44 on touch) named with the email', async () => {
    me.value = { ...me.value, name: 'Ana' }
    render(<AccountMenu signOut={signOut} {...inBar} />)

    const avatar = await screen.findByRole('button', { name: /ana@example\.com/ })

    expect(avatar.getAttribute('aria-haspopup')).toBe('menu')
    expect(avatar.className).toMatch(/(^|\s)h-9(\s|$)/)
    expect(avatar.className).toMatch(/(^|\s)w-9(\s|$)/)
    expect(avatar.className).toMatch(/(^|\s)pointer-coarse:h-11(\s|$)/)
    expect(avatar.className).toMatch(/(^|\s)pointer-coarse:w-11(\s|$)/)
    expect(avatar.className).toMatch(/(^|\s)rounded-full(\s|$)/)
    // The email is in its name, not painted beside it.
    expect(avatar.textContent).not.toContain('ana@example.com')
  })

  it('@id:companies-280-1 while the account loads the bar keeps the avatar place, empty and hidden', () => {
    me.loading = true
    const { container } = render(<AccountMenu signOut={signOut} {...inBar} />)
    me.loading = false

    const slot = container.querySelector('[aria-hidden="true"]')
    expect(slot?.className).toMatch(/(^|\s)h-9(\s|$)/)
    expect(slot?.className).toMatch(/(^|\s)w-9(\s|$)/)
    expect(slot?.className).toMatch(/(^|\s)pointer-coarse:h-11(\s|$)/)
    expect(slot?.className).toMatch(/(^|\s)pointer-coarse:w-11(\s|$)/)
    expect(slot?.textContent).toBe('')
  })

  it('@id:companies-280-1 the avatar shows the email whole in a tooltip', async () => {
    render(<AccountMenu signOut={signOut} {...inBar} />)

    fireEvent.focus(await screen.findByRole('button', { name: /ana@example\.com/ }))

    expect((await screen.findByRole('tooltip')).textContent).toBe('ana@example.com')
  })

  it('@id:companies-280-1 without a name the menu shows the email once', async () => {
    me.value = { ...me.value, name: null }
    const menu = await openMenu(inBar)

    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
  })

  it('in the shell it keeps «Mi cuenta»', async () => {
    me.value = { ...me.value, name: 'Ana' }
    const menu = await openMenu({})

    expect(within(menu).getByText(/Mi cuenta/)).toBeTruthy()
  })
})
