import { clearShellMemory } from '@workampo/ui/layout'
import { afterEach, expect, it, vi } from 'vitest'
import { lastCompanyOf, rememberCompany } from './last-company'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('@id:companies-730-1 what signing out forgets of the menu leaves the last company', () => {
  localStorage.setItem('workampo:menu:app:northwind:u1', '{}')
  rememberCompany({ userId: 'u1', altKey: 'SLB-1234' })

  clearShellMemory()

  expect(localStorage.getItem('workampo:menu:app:northwind:u1')).toBeNull()
  expect(lastCompanyOf('u1')).toBe('SLB-1234')
})

it('@id:companies-730-5 it is kept per account', () => {
  rememberCompany({ userId: 'u1', altKey: 'SLB-1234' })

  expect(lastCompanyOf('u2')).toBeUndefined()
})

it('a browser that refuses storage remembers nothing and breaks nothing', () => {
  const refuse = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)

  rememberCompany({ userId: 'u1', altKey: 'SLB-1234' })

  expect(lastCompanyOf('u1')).toBeUndefined()
})
