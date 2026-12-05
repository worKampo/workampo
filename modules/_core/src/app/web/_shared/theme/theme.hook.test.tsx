import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// First wave of #279: the hook does not exist yet, so it is imported by a variable path and a missing file
// fails the test instead of the run; T4 makes it a static import and the `it.fails` an `it`.
// Contract: `useTheme()` returns { theme: 'light' | 'dark' | 'system', setTheme }; the choice is kept in
// localStorage under `workampo:theme`, and setting it applies it at once to <html class="dark">.
const THEME_HOOK = './theme.hook'
const load = () => import(/* @vite-ignore */ THEME_HOOK)

const THEME_KEY = 'workampo:theme'
const root = document.documentElement

function fakeSystem(dark: boolean) {
  const listeners = new Set<() => void>()
  const media = {
    matches: dark,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal('matchMedia', () => media)

  return (next: boolean) => {
    media.matches = next
    for (const listener of listeners) listener()
  }
}

beforeEach(() => {
  root.classList.remove('dark')
  localStorage.clear()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function renderTheme() {
  const { useTheme } = await load()
  return renderHook(() => useTheme())
}

describe('the theme choice', () => {
  it.fails('@id:companies-279-4 is «system» by default and the page follows the system', async () => {
    const setSystemDark = fakeSystem(false)
    const { result } = await renderTheme()

    expect(result.current.theme).toBe('system')
    act(() => setSystemDark(true))

    expect(root.classList.contains('dark')).toBe(true)
    act(() => setSystemDark(false))
    expect(root.classList.contains('dark')).toBe(false)
  })

  it.fails('@id:companies-279-3 choosing dark applies it at once and keeps it in the browser', async () => {
    fakeSystem(false)
    const { result } = await renderTheme()

    act(() => result.current.setTheme('dark'))

    expect(result.current.theme).toBe('dark')
    expect(root.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
  })

  it.fails('@id:companies-279-3 a later visit starts from the kept choice', async () => {
    fakeSystem(false)
    localStorage.setItem(THEME_KEY, 'dark')

    const { result } = await renderTheme()

    expect(result.current.theme).toBe('dark')
  })

  it.fails('@id:companies-279-4 a kept choice ignores the system, going back to «system» follows it again', async () => {
    const setSystemDark = fakeSystem(false)
    const { result } = await renderTheme()
    act(() => result.current.setTheme('light'))

    act(() => setSystemDark(true))
    expect(root.classList.contains('dark')).toBe(false)
    act(() => result.current.setTheme('system'))

    expect(root.classList.contains('dark')).toBe(true)
    expect(result.current.theme).toBe('system')
  })

  it.fails('an unknown kept value reads as «system»', async () => {
    fakeSystem(true)
    localStorage.setItem(THEME_KEY, 'sepia')

    const { result } = await renderTheme()

    expect(result.current.theme).toBe('system')
    expect(root.classList.contains('dark')).toBe(true)
  })

  it.fails('a browser that refuses storage still changes the theme for this visit', async () => {
    fakeSystem(false)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    const { result } = await renderTheme()

    act(() => result.current.setTheme('dark'))

    expect(result.current.theme).toBe('dark')
    expect(root.classList.contains('dark')).toBe(true)
  })
})
