import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { ORIGIN } from './index.test-support'

// Ticket 438: how the Worker resolves the help's addresses. `/docs` and `/docs/bo` are shown in the
// person's language; any other address under them leads to one of the two.

const COOKIE = '__Host-help-lang'

type Asked = { acceptLanguage?: string | undefined; cookie?: string | undefined }

const help = (path: string, { acceptLanguage, cookie }: Asked = {}) =>
  exports.default.fetch(`${ORIGIN}${path}`, {
    redirect: 'manual',
    headers: {
      ...(acceptLanguage !== undefined && { 'Accept-Language': acceptLanguage }),
      ...(cookie !== undefined && { Cookie: cookie }),
    },
  })

const varies = (response: Response) =>
  (response.headers.get('Vary') ?? '').split(',').map((name) => name.trim().toLowerCase())

const TITLES = {
  '/docs': { es: 'Ayuda', en: 'Help', ca: 'Ajuda' },
  '/docs/bo': { es: 'Ayuda del backoffice', en: 'Backoffice help', ca: 'Ajuda del backoffice' },
} as const

const PAGES = ['/docs', '/docs/bo'] as const

// The languages: [Accept-Language, cookie, the language shown].
const CASES = [
  ['ca', undefined, 'ca'],
  ['es-ES,es;q=0.9,en;q=0.8', undefined, 'es'],
  // The first one we have, by weight, not by position.
  ['fr-FR, es;q=0.5, ca;q=0.8', undefined, 'ca'],
  ['fr-FR,de;q=0.9', undefined, 'en'],
  [undefined, undefined, 'en'],
  ['../es, <script>es;q=abc', undefined, 'en'],
  // The language the app shows comes first.
  ['es-ES', `${COOKIE}=ca`, 'ca'],
  ['ca', `${COOKIE}=es`, 'es'],
  ['es-ES', `${COOKIE}=en`, 'en'],
  [undefined, `${COOKIE}=ca`, 'ca'],
  ['en', `a=1; ${COOKIE}=ca; b=2`, 'ca'],
  // Any other value counts as absent, and so does a cookie of another name.
  ['es', `${COOKIE}=fr`, 'es'],
  ['es', `${COOKIE}=`, 'es'],
  ['es', `${COOKIE}=CA`, 'es'],
  ['es', `${COOKIE}=ca-ES`, 'es'],
  ['es', `${COOKIE}=../ca`, 'es'],
  ['es', `${COOKIE}=%E2%98%83`, 'es'],
  ['es', '__Host-lang=ca', 'es'],
  ['es', `x${COOKIE}=ca`, 'es'],
  [undefined, `${COOKIE}=xx`, 'en'],
] as const

describe('@id:public-site-438-1 the help at its address, in the language of the person', () => {
  for (const path of PAGES)
    for (const [acceptLanguage, cookie, language] of CASES)
      it.fails(`${path} with Accept-Language ${JSON.stringify(acceptLanguage)} and cookie ${JSON.stringify(cookie)} is in ${language}`, async () => {
        const response = await help(path, { acceptLanguage, cookie })

        // No redirect: the page itself, with the URL as it is.
        expect(response.status).toBe(200)
        expect(response.headers.get('Location')).toBeNull()
        expect(response.headers.get('Content-Type')).toContain('text/html')
        expect(varies(response)).toEqual(expect.arrayContaining(['accept-language', 'cookie']))
        const html = await response.text()
        expect(html).toMatch(new RegExp(`<html[^>]*\\slang="${language}"`))
        const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]
        expect(heading?.replace(/<[^>]*>/g, '').trim()).toBe(TITLES[path][language])
      })

  it.fails('a query on /docs changes nothing', async () => {
    const response = await help('/docs?next=https://evil.example', { acceptLanguage: 'es' })

    expect(response.status).toBe(200)
    expect(response.headers.get('Location')).toBeNull()
  })
})

// Whatever is asked, the Location is the constant.
async function expectSentTo(path: string, to: '/docs' | '/docs/bo') {
  for (const asked of [{}, { acceptLanguage: 'ca', cookie: `${COOKIE}=es` }]) {
    const response = await help(path, asked)

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(to)
  }
}

describe('@id:public-site-438-2 every key of the app leads to the help’s home', () => {
  for (const key of [
    'team/member',
    'home',
    'companies',
    'structure',
    'history/entry',
    'team/member/',
    // Starts as the backoffice's, and is not one.
    'bogus',
    'board',
  ])
    it.fails(`/docs/${key} redirects to /docs`, () => expectSentTo(`/docs/${key}`, '/docs'))
})

describe('@id:public-site-438-3 every key of the backoffice leads to its page', () => {
  for (const key of ['companies', 'structure/unit', 'a/b/c/d', 'ca%C3%B1%C3%B3n'])
    it.fails(`/docs/bo/${key} redirects to /docs/bo`, () =>
      expectSentTo(`/docs/bo/${key}`, '/docs/bo'))
})

// Keys that look like a way out. A backslash written as is reaches the Worker as a slash.
const HOSTILE = [
  ['the URL of another domain', 'https://evil.example/login'],
  ['a protocol-relative URL', '/evil.example'],
  ['encoded slashes', '%2F%2Fevil.example'],
  ['an encoded URL', 'https%3A%2F%2Fevil.example%2Fx'],
  ['backslashes', '\\\\evil.example'],
  ['encoded backslashes', '%5C%5Cevil.example'],
  ['encoded dot segments', '..%2F..%2Fapi'],
  ['unicode', 'ñandú/🐄/%E2%80%AE'],
  ['an encoded line break', 'x%0D%0ALocation:%20https://evil.example'],
  ['a broken escape', '%zz%'],
  ['a null', '%00'],
  ['a query', 'team?next=https://evil.example&url=//evil.example'],
  ['a very long key', 'a'.repeat(8000)],
] as const

describe('@id:public-site-438-4 only keys, never an address from outside', () => {
  for (const [what, key] of HOSTILE) {
    it.fails(`${what} under /docs/ redirects to /docs`, () => expectSentTo(`/docs/${key}`, '/docs'))
    it.fails(`${what} under /docs/bo/ redirects to /docs/bo`, () =>
      expectSentTo(`/docs/bo/${key}`, '/docs/bo'))
  }
})
