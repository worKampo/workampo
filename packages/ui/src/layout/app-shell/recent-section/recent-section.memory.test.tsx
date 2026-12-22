import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { clearShellMemory, useShellMemory } from '../memory/_shared/use-shell-memory'
import { MEMORY_PREFIX, OLD_SIDEBAR_KEY } from '../test-support/_shared/fixtures.test-support'

// Ticket #446: what the browser remembers of the menu, per area, company and person.

const SCOPE = 'app:northwind:u1'
const KEY = `${MEMORY_PREFIX}${SCOPE}`

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

async function open(scope = SCOPE) {
  return renderHook(() => useShellMemory(scope))
}

it('with nothing saved the menu is pinned and every section is left to the current page', async () => {
  const { result } = await open()

  expect(result.current.collapsed).toBe(false)
  expect(result.current.open).toEqual({})
})

it('what was saved is read at the first render, so the menu never flashes open', async () => {
  localStorage.setItem(KEY, JSON.stringify({ collapsed: true, open: { company: true } }))
  const seen: boolean[] = []

  renderHook(() => {
    seen.push(useShellMemory(SCOPE).collapsed)
  })

  expect(seen[0]).toBe(true)
})

it('releasing the menu is saved under the key of the area, company and person', async () => {
  const { result } = await open()

  act(() => result.current.setCollapsed(true))

  expect(result.current.collapsed).toBe(true)
  expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({
    collapsed: true,
    open: {},
  })
  expect(localStorage.getItem(OLD_SIDEBAR_KEY)).toBeNull()
  expect(Object.keys(localStorage)).toEqual([KEY])
})

it('@id:companies-446-5 opening and closing a section is saved as booleans by its id', async () => {
  const { result } = await open()

  act(() => result.current.setOpen('company', true))
  act(() => result.current.setOpen('catalog', false))

  expect(result.current.open).toEqual({ company: true, catalog: false })
  expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({
    collapsed: false,
    open: { company: true, catalog: false },
  })
})

it('another person, company or area in the same browser never sees what was saved', async () => {
  localStorage.setItem(KEY, JSON.stringify({ collapsed: true, open: { company: true } }))

  for (const scope of ['app:northwind:u2', 'app:sol-bakery:u1', 'bo:northwind:u1']) {
    const { result } = await open(scope)
    expect(result.current.collapsed, scope).toBe(false)
    expect(result.current.open, scope).toEqual({})
  }
})

it('clearing removes every key of the menu and the old one, and nothing else', async () => {
  localStorage.setItem(`${MEMORY_PREFIX}app:northwind:u1`, '{"collapsed":true}')
  localStorage.setItem(`${MEMORY_PREFIX}app:sol-bakery:u2`, '{"collapsed":true}')
  localStorage.setItem(`${MEMORY_PREFIX}bo:staff:u3`, '{"collapsed":true}')
  localStorage.setItem(OLD_SIDEBAR_KEY, 'rail')
  localStorage.setItem('workampo:theme', 'dark')

  clearShellMemory()

  expect(Object.keys(localStorage)).toEqual(['workampo:theme'])
})

it('clearing in a browser that refuses storage raises nothing', async () => {
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError')
  })
  vi.spyOn(Storage.prototype, 'key').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError')
  })

  expect(() => clearShellMemory()).not.toThrow()
})

for (const broken of [
  '{',
  '',
  'null',
  '[]',
  '"menu"',
  '42',
  'true',
  '{"collapsed":"yes","open":[]}',
]) {
  it(`a saved value of ${JSON.stringify(broken)} gives the defaults`, async () => {
    localStorage.setItem(KEY, broken)

    const { result } = await open()

    expect(result.current.collapsed).toBe(false)
    expect(result.current.open).toEqual({})
  })
}

it('unknown keys and values that are not booleans are dropped, and never reach the page as markup', async () => {
  localStorage.setItem(
    KEY,
    '{"collapsed":true,"evil":"<img src=x onerror=alert(1)>","open":{"company":true,"b":"yes","c":1,"__proto__":{"polluted":true},"d":null}}',
  )

  const { result } = await open()

  expect(result.current.collapsed).toBe(true)
  expect(result.current.open).toEqual({ company: true })
  expect(Reflect.get({}, 'polluted')).toBeUndefined()
})

it('the open map reads only its own keys, never the prototype', async () => {
  localStorage.setItem(
    KEY,
    '{"open":{"company":true,"constructor":true,"__proto__":true,"toString":false}}',
  )

  const { result } = await open()
  const check = () => {
    const map = result.current.open as Record<string, boolean | undefined>
    expect(
      Reflect.get(map, 'toString') === undefined ||
        typeof Reflect.get(map, 'toString') === 'boolean',
    ).toBe(true)
    expect(Reflect.getPrototypeOf(map)).toBeNull()
    expect(Reflect.get({}, 'constructor')).toBe(Object)
    expect(Reflect.getPrototypeOf({})).toBe(Object.prototype)
  }
  check()
  act(() => result.current.setOpen('catalog', true))
  check()
  act(() => result.current.setOpen('__proto__', true))
  check()
  expect(Object.keys(result.current.open).sort()).toEqual([
    '__proto__',
    'catalog',
    'company',
    'constructor',
    'toString',
  ])
  const fresh = (await open('app:other:u1')).result
  expect(Reflect.get(fresh.current.open, 'toString')).toBeUndefined()
  expect(Reflect.get(fresh.current.open, 'constructor')).toBeUndefined()
  act(() => fresh.current.setOpen('company', true))
  expect(Reflect.get(fresh.current.open, 'toString')).toBeUndefined()
  expect(Reflect.get(fresh.current.open, 'constructor')).toBeUndefined()
})

it('a browser that refuses to read or write still gives a menu that folds', async () => {
  const refuse = () => {
    throw new DOMException('denied', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)

  const { result } = await open()
  expect(result.current.collapsed).toBe(false)
  act(() => result.current.setCollapsed(true))
  act(() => result.current.setOpen('company', true))

  expect(result.current.collapsed).toBe(true)
  expect(result.current.open).toEqual({ company: true })
})
