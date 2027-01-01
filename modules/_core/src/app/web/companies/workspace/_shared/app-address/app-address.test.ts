import { expect, it } from 'vitest'
import { appAddress } from './app-address.hook'

it('on the shared host it is under /c/<slug>, whatever the page', () => {
  const address = `${window.location.host}/c/northwind`

  expect(appAddress('northwind', '/c/northwind')).toBe(address)
  expect(appAddress('northwind', '/c/northwind/settings')).toBe(address)
})

it('on its own subdomain it is the host alone', () => {
  expect(appAddress('northwind', '/settings')).toBe(window.location.host)
})
