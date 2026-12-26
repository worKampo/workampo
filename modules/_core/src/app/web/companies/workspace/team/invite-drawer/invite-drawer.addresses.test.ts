import { describe, expect, it } from 'vitest'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { addressesOf, refusedIn } from './invite-drawer.addresses'

describe('who would be invited', () => {
  it('is each good address once, as it is sent, and the rest are counted apart', () => {
    expect(
      addressesOf(['Ana@Example.com', 'luis@example.com', 'ana@example.com', 'nope'], ''),
    ).toEqual({
      emails: ['ana@example.com', 'luis@example.com'],
      skipped: 1,
    })
  })

  it('has the one being written once it is good, and does not call it wrong before', () => {
    expect(addressesOf(['ana@example.com'], 'luis@')).toEqual({
      emails: ['ana@example.com'],
      skipped: 0,
    })
    expect(addressesOf([], 'luis@example.com').emails).toEqual(['luis@example.com'])
    expect(addressesOf(['luis@example.com'], 'luis@example.com').emails).toHaveLength(1)
  })
})

describe('the addresses the API refused', () => {
  it('are found by their place, and what points elsewhere is left out', () => {
    const error = new ApiError({
      code: 'companies.already_member',
      status: 409,
      errors: [
        { pointer: '/items/1/email', code: 'companies.already_member' },
        { pointer: '/items/9/email', code: 'companies.already_member' },
        { pointer: '/items/0/roleKey', code: 'companies.role_not_held' },
      ],
    })

    expect([...refusedIn(error, ['ana@example.com', 'luis@example.com'])]).toEqual([
      ['luis@example.com', 'companies.already_member'],
    ])
  })
})
