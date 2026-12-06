import { cleanup, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../i18n/i18n'
import { AccountMenu } from './account-menu'

const me = vi.hoisted(() => ({
  value: { id: 'u1', email: 'ana@example.com', name: 'Ana' as string | null },
}))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ getQueryData: vi.fn() }) }))
vi.mock('#app/use-cases/_shared/api-client-context', () => ({ useApiClient: () => ({}) }))
vi.mock('#app/use-cases/access/me.hook', () => ({
  meQueryOptions: () => ({ queryKey: ['me'] }),
  useMe: () => ({ data: me.value }),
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

async function openMenu(props: { pill?: boolean }) {
  render(<AccountMenu signOut={signOut} {...props} />)
  await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com|Ana/ }))
  return screen.findByRole('menu')
}

describe('the account menu', () => {
  it('@id:companies-280-1 as a pill it opens above, with language, theme and sign-out but no «Mi cuenta»', async () => {
    const menu = await openMenu({ pill: true })

    expect(menu.getAttribute('data-side')).toBe('top')
    expect(within(menu).getByRole('group', { name: 'Idioma' })).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Tema' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })).toBeTruthy()
    expect(within(menu).queryByText(/Mi cuenta/)).toBeNull()
  })

  it('@id:companies-280-1 without a name the menu shows the email once', async () => {
    me.value = { ...me.value, name: null }
    const menu = await openMenu({ pill: true })

    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
  })

  it('in the shell it keeps «Mi cuenta»', async () => {
    me.value = { ...me.value, name: 'Ana' }
    const menu = await openMenu({})

    expect(within(menu).getByText(/Mi cuenta/)).toBeTruthy()
  })
})
