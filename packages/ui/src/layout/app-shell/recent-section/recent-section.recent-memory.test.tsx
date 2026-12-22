import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { forgetRecentPages, useRecentPages } from '../memory/_shared/use-recent-pages'
import { clearShellMemory } from '../memory/_shared/use-shell-memory'
import { MEMORY_PREFIX } from '../test-support/_shared/fixtures.test-support'

// Ticket #448: the pages the person opened last, kept in the browser per area, company and person.

const SCOPE = 'app:northwind:u1'
const KEY = `${MEMORY_PREFIX}recent:${SCOPE}`

afterEach(() => {
  forgetRecentPages()
  vi.restoreAllMocks()
  localStorage.clear()
})

const open = (scope = SCOPE) => renderHook(() => useRecentPages(scope))

it('@id:companies-448-1 with nothing kept there are no recent pages', () => {
  expect(open().result.current.ids).toEqual([])
})

it('@id:companies-448-1 the last page opened goes first and is kept under the key of the area, company and person', () => {
  const { result } = open()

  act(() => result.current.visit('structure'))
  act(() => result.current.visit('team'))

  expect(result.current.ids).toEqual(['team', 'structure'])
  expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual(['team', 'structure'])
})

it('@id:companies-448-1 a page opened again moves to the front and counts once', () => {
  const { result } = open()

  for (const id of ['a', 'b', 'c', 'b']) act(() => result.current.visit(id))

  expect(result.current.ids).toEqual(['b', 'c', 'a'])
})

it('@id:companies-448-1 opening the page that is already first writes nothing', () => {
  const { result } = open()
  act(() => result.current.visit('team'))
  const write = vi.spyOn(Storage.prototype, 'setItem')

  act(() => result.current.visit('team'))

  expect(write).not.toHaveBeenCalled()
})

it('@id:companies-448-1 eight pages are kept, the oldest dropped', () => {
  const { result } = open()

  for (let n = 1; n <= 9; n += 1) act(() => result.current.visit(`p${n}`))

  expect(result.current.ids).toHaveLength(8)
  expect(result.current.ids[0]).toBe('p9')
  expect(result.current.ids).not.toContain('p1')
})

it('what was kept is read at the first render', () => {
  localStorage.setItem(KEY, JSON.stringify(['team', 'structure']))
  const seen: string[][] = []

  renderHook(() => {
    seen.push([...useRecentPages(SCOPE).ids])
  })

  expect(seen[0]).toEqual(['team', 'structure'])
})

it.each([
  ['broken JSON', '{nope'],
  ['an object', '{"a":1}'],
  ['a string', '"team"'],
])('%s is ignored: the list starts empty', (_name, raw) => {
  localStorage.setItem(KEY, raw)

  expect(open().result.current.ids).toEqual([])
})

it('only text ids are read, once each', () => {
  localStorage.setItem(KEY, JSON.stringify(['team', 3, null, 'team', 'structure']))

  expect(open().result.current.ids).toEqual(['team', 'structure'])
})

it('another company or another person in the same browser has their own list', () => {
  const { result } = open()
  act(() => result.current.visit('team'))

  expect(open('app:acme:u1').result.current.ids).toEqual([])
  expect(open('app:northwind:u2').result.current.ids).toEqual([])
  expect(open('bo::u1').result.current.ids).toEqual([])
})

it('a change of scope shows the list of the new one', () => {
  localStorage.setItem(`${MEMORY_PREFIX}recent:app:acme:u1`, JSON.stringify(['roles']))
  const { result, rerender } = renderHook(({ scope }) => useRecentPages(scope), {
    initialProps: { scope: SCOPE },
  })
  act(() => result.current.visit('team'))

  rerender({ scope: 'app:acme:u1' })

  expect(result.current.ids).toEqual(['roles'])
})

it('a browser that refuses storage keeps the visit for the next mount, until sign-out', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  const first = open()
  act(() => first.result.current.visit('team'))
  first.unmount()

  expect(open().result.current.ids).toEqual(['team'])

  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => undefined)
  clearShellMemory()

  expect(open().result.current.ids).toEqual([])
})

it('a browser that refuses storage still gives the list for the visit', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  const { result } = open()

  act(() => result.current.visit('team'))

  expect(result.current.ids).toEqual(['team'])
})

it('signing out forgets the recent pages with the rest of the menu', () => {
  const { result } = open()
  act(() => result.current.visit('team'))

  clearShellMemory()

  expect(localStorage.getItem(KEY)).toBeNull()
})
