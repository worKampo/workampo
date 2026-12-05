import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import themeScript from '../../public/theme.js?raw'

const THEME_KEY = 'workampo:theme'
const root = document.documentElement

// A matchMedia of its own: jsdom has none. `setSystemDark` plays the system changing its theme.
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

// The classic script of apps/web/public/theme.js, run as the browser runs it in <head>.
function runThemeScript() {
  new Function(themeScript)()
}

beforeEach(() => {
  root.classList.remove('dark')
  root.removeAttribute('data-theme')
  localStorage.clear()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('theme.js before the first paint', () => {
  it('@id:companies-279-3 applies the dark theme kept in the browser although the system is light', () => {
    fakeSystem(false)
    localStorage.setItem(THEME_KEY, 'dark')

    runThemeScript()

    expect(root.classList.contains('dark')).toBe(true)
  })

  it('@id:companies-279-3 applies the light theme kept in the browser although the system is dark', () => {
    fakeSystem(true)
    localStorage.setItem(THEME_KEY, 'light')

    runThemeScript()

    expect(root.classList.contains('dark')).toBe(false)
  })

  it('@id:companies-279-4 a kept choice does not follow the system, and «system» does', () => {
    const setSystemDark = fakeSystem(false)
    localStorage.setItem(THEME_KEY, 'dark')
    runThemeScript()
    setSystemDark(false)
    expect(root.classList.contains('dark')).toBe(true)

    localStorage.setItem(THEME_KEY, 'system')
    setSystemDark(true)
    expect(root.classList.contains('dark')).toBe(true)
    setSystemDark(false)
    expect(root.classList.contains('dark')).toBe(false)
  })

  it('with nothing kept, an unknown value or a browser that refuses storage it follows the system', () => {
    const setSystemDark = fakeSystem(true)
    localStorage.setItem(THEME_KEY, 'sepia')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })

    runThemeScript()
    expect(root.classList.contains('dark')).toBe(true)
    setSystemDark(false)

    expect(root.classList.contains('dark')).toBe(false)
    // The script must have read the storage for this to mean anything about a browser refusing it.
    expect(Storage.prototype.getItem).toHaveBeenCalledWith(THEME_KEY)
  })

  it('a choice kept on the page survives a system change when the browser refuses storage', () => {
    const setSystemDark = fakeSystem(false)
    root.dataset.theme = 'dark'
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })

    runThemeScript()
    setSystemDark(false)
    setSystemDark(true)

    expect(root.classList.contains('dark')).toBe(true)
    setSystemDark(false)
    expect(root.classList.contains('dark')).toBe(true)
  })
})
