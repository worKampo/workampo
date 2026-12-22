import { describe, expect, it } from 'vitest'
import { companyAddress } from './company-address.logic'

describe('companyAddress', () => {
  it('@id:companies-328-2 path mode puts the host and /c/ before the slug', () => {
    expect(companyAddress({ mode: 'path', publicBaseUrl: 'https://app.example.com' })).toEqual({
      before: 'app.example.com/c/',
      after: '',
    })
  })

  it('@id:companies-328-2 subdomain mode puts the host suffix and /app after the slug', () => {
    expect(
      companyAddress({
        mode: 'subdomain',
        publicBaseUrl: 'https://app.example.com',
        hostSuffix: '.workampo.com',
      }),
    ).toEqual({ before: '', after: '.workampo.com/app' })
  })

  it('@id:companies-328-2 a base URL with a trailing slash gives no double slash', () => {
    expect(companyAddress({ mode: 'path', publicBaseUrl: 'https://app.example.com/' })).toEqual({
      before: 'app.example.com/c/',
      after: '',
    })
  })

  it('@id:companies-328-2 keeps a port of the base URL', () => {
    expect(companyAddress({ mode: 'path', publicBaseUrl: 'http://localhost:8787' })).toEqual({
      before: 'localhost:8787/c/',
      after: '',
    })
  })

  it('@id:companies-328-2 a host that contains the sentinel text still splits at the slug', () => {
    // A sentinel that real hosts could contain would cut the address in the wrong place.
    expect(companyAddress({ mode: 'path', publicBaseUrl: 'https://slug.example.com' })).toEqual({
      before: 'slug.example.com/c/',
      after: '',
    })
    expect(
      companyAddress({
        mode: 'subdomain',
        publicBaseUrl: 'https://app.example.com',
        hostSuffix: '.slug.com',
      }),
    ).toEqual({ before: '', after: '.slug.com/app' })
  })
})
