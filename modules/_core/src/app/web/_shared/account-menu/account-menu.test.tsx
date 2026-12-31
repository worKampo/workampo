import { cleanup, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../i18n/i18n'
import { AccountMenu } from './account-menu'

const me = vi.hoisted(() => ({
  value: { id: 'u1', email: 'ana@example.com', name: 'Ana' as string | null },
  loading: false,
}))

vi.mock('@tanstack/react-router', () => ({
  createLink: (link: unknown) => link,
  useNavigate: () => vi.fn(),
  useRouter: () => ({}),
}))
vi.mock('@tanstack/react-query', () => ({
  skipToken: Symbol('skip'),
  useQuery: () => ({ data: undefined }),
  useQueryClient: () => ({ getQueryData: vi.fn() }),
}))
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

// `bar` is the card screens' top bar (ticket 280, round 6): the trigger shows who signed in (ticket 313) and the menu opens downwards.
// Spread so these compile before the prop exists.
const inBar = { bar: true }

async function openMenu(props: object) {
  render(<AccountMenu signOut={signOut} {...props} />)
  await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com|Ana/ }))
  return screen.findByRole('menu')
}

describe('the account menu', () => {
  it('@id:companies-280-1 in the top bar it opens downwards, with email, «Mi cuenta», language, theme and sign-out', async () => {
    me.value = { ...me.value, name: 'Ana' }
    const menu = await openMenu(inBar)

    expect(menu.getAttribute('data-side')).toBe('bottom')
    expect(menu.getAttribute('data-align')).toBe('end')
    expect(within(menu).getByText('ana@example.com')).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Idioma' })).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Tema' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Mi cuenta' })).toBeTruthy()
  })

  it('@id:companies-313-3 in the top bar the trigger shows who signed in: avatar, name and email, 44 px high', async () => {
    me.value = { ...me.value, name: 'Ana' }
    render(<AccountMenu signOut={signOut} {...inBar} />)

    const trigger = await screen.findByRole('button', { name: /Ana/ })

    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.className).toMatch(/(^|\s)h-11(\s|$)/)
    expect(trigger.textContent).toContain('Ana')
    expect(trigger.textContent).toContain('ana@example.com')
  })

  it('@id:companies-313-3 in the top bar the trigger is round and only the avatar on a phone', async () => {
    me.value = { ...me.value, name: 'Ana' }
    render(<AccountMenu signOut={signOut} {...inBar} />)

    const trigger = await screen.findByRole('button', { name: /Ana/ })

    expect(trigger.className).toMatch(/(^|\s)max-sm:w-11(\s|$)/)
    expect(trigger.className).toMatch(/(^|\s)max-sm:rounded-full(\s|$)/)
  })

  it('@id:companies-313-3 while the account loads the bar keeps the place of the button, empty and hidden', () => {
    me.loading = true
    const { container } = render(<AccountMenu signOut={signOut} {...inBar} />)
    me.loading = false

    const slot = container.querySelector('[aria-hidden="true"]')
    expect(slot?.className).toMatch(/(^|\s)h-11(\s|$)/)
    expect(slot?.className).toMatch(/(^|\s)w-11(\s|$)/)
    expect(slot?.textContent).toBe('')
  })

  it('@id:companies-280-1 without a name the menu shows the email once', async () => {
    me.value = { ...me.value, name: null }
    const menu = await openMenu(inBar)

    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
  })

  it('in the shell it keeps «Mi cuenta»', async () => {
    me.value = { ...me.value, name: 'Ana' }
    const menu = await openMenu({ slug: 'northwind' })

    expect(within(menu).getByText(/Mi cuenta/)).toBeTruthy()
  })
})
