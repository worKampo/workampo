import { describe, expect, it } from 'vitest'
import { alternates, sitemapXml } from './landing.addresses'

const SITE = new URL('https://app.test')

describe('the addresses of the landing', () => {
  it('names one page per language, and / for any other', () => {
    expect(alternates(SITE)).toEqual([
      { hreflang: 'en', href: 'https://app.test/en/' },
      { hreflang: 'es', href: 'https://app.test/es/' },
      { hreflang: 'ca', href: 'https://app.test/ca/' },
      { hreflang: 'x-default', href: 'https://app.test/' },
    ])
  })

  it('lists every language in the sitemap, each with all its alternates', () => {
    const xml = sitemapXml(SITE)

    expect(xml.match(/<loc>[^<]+/g)).toEqual([
      '<loc>https://app.test/en/',
      '<loc>https://app.test/es/',
      '<loc>https://app.test/ca/',
    ])
    expect(xml.match(/hreflang="x-default"/g)).toHaveLength(3)
  })
})
