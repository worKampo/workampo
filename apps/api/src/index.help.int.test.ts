import { env, exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { app } from './index'
import { newSession, ORIGIN } from './index.test-support'

// Tickets 438 and 673: how the Worker resolves the help's addresses. `/docs`, `/docs/bo` and each published
// guide are shown in the person's language; any other address under them leads to one of those.

const COOKIE = '__Host-lang'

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
  '/docs/invitation': {
    es: 'Entrar con una invitación',
    en: 'Join with an invitation',
    ca: 'Entrar amb una invitació',
  },
  '/docs/home': {
    es: 'Primeros pasos de tu empresa',
    en: 'First steps of your company',
    ca: 'Primers passos de la teva empresa',
  },
  '/docs/team': {
    es: 'Equipo: las personas de tu empresa',
    en: 'Team: the people of your company',
    ca: 'Equip: les persones de la teva empresa',
  },
  '/docs/roles': {
    es: 'Roles: qué puede hacer cada uno',
    en: 'Roles: what each one can do',
    ca: 'Rols: què pot fer cadascun',
  },
  '/docs/structure': {
    es: 'Unidades: la estructura de tu empresa',
    en: 'Units: the structure of your company',
    ca: 'Unitats: l’estructura de la teva empresa',
  },
  '/docs/settings': {
    es: 'Configuración: los datos de tu empresa',
    en: 'Settings: the details of your company',
    ca: 'Configuració: les dades de la teva empresa',
  },
  '/docs/history': {
    es: 'Historial de la empresa',
    en: 'Company history',
    ca: 'Historial de l’empresa',
  },
  '/docs/account': {
    es: 'Mi cuenta: tu nombre, tu idioma y tus empresas',
    en: 'My account: your name, your language and your companies',
    ca: 'El meu compte: el teu nom, el teu idioma i les teves empreses',
  },
  '/docs/changelog': {
    es: 'Novedades',
    en: 'What’s new',
    ca: 'Novetats',
  },
} as const

const PAGES = [
  '/docs',
  '/docs/bo',
  '/docs/invitation',
  '/docs/home',
  '/docs/team',
  '/docs/roles',
  '/docs/structure',
  '/docs/settings',
  '/docs/history',
  '/docs/account',
  '/docs/changelog',
] as const

// The languages: [Accept-Language, cookie, the language shown].
const CASES = [
  ['ca', undefined, 'ca'],
  ['es-ES,es;q=0.9,en;q=0.8', undefined, 'es'],
  // The first one we have, by weight, not by position.
  ['fr-FR, es;q=0.5, ca;q=0.8', undefined, 'ca'],
  ['fr-FR,de;q=0.9', undefined, 'en'],
  [undefined, undefined, 'en'],
  ['../es, <script>es;q=abc', undefined, 'en'],
  // The one chosen before signing in comes first.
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
  ['es', 'lang=ca', 'es'],
  ['es', `x${COOKIE}=ca`, 'es'],
  [undefined, `${COOKIE}=xx`, 'en'],
] as const

describe('@id:public-site-438-1 the help at its address, in the language of the person', () => {
  for (const path of PAGES)
    for (const [acceptLanguage, cookie, language] of CASES)
      it(`${path} with Accept-Language ${JSON.stringify(acceptLanguage)} and cookie ${JSON.stringify(cookie)} is in ${language}`, async () => {
        const response = await help(path, { acceptLanguage, cookie })

        // No redirect: the page itself, with the URL as it is.
        expect(response.status).toBe(200)
        expect(response.headers.get('Location')).toBeNull()
        expect(response.headers.get('Content-Type')).toContain('text/html')
        expect(varies(response)).toEqual(expect.arrayContaining(['accept-language', 'cookie']))
        const html = await response.text()
        expect(html).toMatch(new RegExp(`<html[^>]*\\slang="${language}"`))
        const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]
        // The text of the title, before the drawn full stop.
        expect(heading?.split('<')[0]?.trim()).toBe(TITLES[path][language])
      })

  it('a query on /docs changes nothing', async () => {
    const response = await help('/docs?next=https://evil.example', { acceptLanguage: 'es' })

    expect(response.status).toBe(200)
    expect(response.headers.get('Location')).toBeNull()
  })
})

async function shownIn(path: string, asked: Asked) {
  const response = await help(path, asked)
  expect(response.status).toBe(200)
  // The language is this person's: nobody else's cache may keep the page.
  expect(response.headers.get('Cache-Control')).toBe('private, no-cache')

  return (await response.text()).match(/<html[^>]*\slang="(\w+)"/)?.[1]
}

async function sessionIn(language: string) {
  const token = await newSession()
  const response = await exports.default.fetch(`${ORIGIN}/api/me`, {
    method: 'PATCH',
    headers: {
      Origin: ORIGIN,
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
    },
    body: JSON.stringify({ language }),
  })
  expect(response.status).toBe(200)

  return token
}

describe('the help in the language of the account', () => {
  for (const path of PAGES) {
    it(`@id:public-site-438-1 with a session, ${path} is in the account’s, before the cookie and the browser`, async () => {
      const cookie = `${COOKIE}=en; __Host-session=${await sessionIn('ca')}`

      expect(await shownIn(path, { acceptLanguage: 'es-ES', cookie })).toBe('ca')
    })

    it(`@id:public-site-438-1 with a session that is no longer valid, ${path} is in the cookie’s or the browser’s`, async () => {
      const token = await sessionIn('ca')
      await env.DB_GLOBAL.prepare(
        "UPDATE core_user_session SET revoked_at = '2026-01-01T00:00:00.000Z' WHERE revoked_at IS NULL",
      ).run()
      const session = `__Host-session=${token}`

      expect(await shownIn(path, { acceptLanguage: 'es', cookie: session })).toBe('es')
      expect(
        await shownIn(path, { acceptLanguage: 'es', cookie: `${session}; ${COOKIE}=en` }),
      ).toBe('en')
      expect(await shownIn(path, { acceptLanguage: 'es', cookie: '__Host-session=unknown' })).toBe(
        'es',
      )
    })
  }
})

const langOf = async (path: string, asked: Asked = {}) =>
  (await (await help(path, asked)).text()).match(/<html[^>]*\slang="(\w+)"/)?.[1]

describe('the help opened from the app, in the language it shows', () => {
  for (const path of PAGES)
    it(`@id:public-site-841-1 ${path}?lang=ca is in Catalan, before the cookie and the browser`, async () => {
      const asked = { acceptLanguage: 'en', cookie: `${COOKIE}=es` }

      expect(await shownIn(`${path}?lang=ca`, asked)).toBe('ca')
    })

  it('@id:public-site-841-1 comes before the account’s too, which stays as it was', async () => {
    const cookie = `__Host-session=${await sessionIn('es')}`

    const response = await help('/docs/settings?lang=ca', { acceptLanguage: 'en', cookie })

    expect(response.headers.get('Set-Cookie')).toBeNull()
    expect(await response.text()).toMatch(/<html[^>]*\slang="ca"/)
    expect(await shownIn('/docs/settings', { acceptLanguage: 'en', cookie })).toBe('es')
  })

  for (const [path, to] of [
    ['/docs/structure/unit', '/docs/structure'],
    ['/docs/roles/admin', '/docs/roles'],
    ['/docs/companies', '/docs'],
    ['/docs/bo/companies', '/docs/bo'],
    ['/docs/changelog/', '/docs/changelog'],
  ] as const)
    it(`@id:public-site-841-2 ${path} keeps it on the way to ${to}`, async () => {
      const response = await help(`${path}?lang=ca`, { acceptLanguage: 'en' })

      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toBe(`${to}?lang=ca`)
    })

  for (const bad of [
    'fr',
    '',
    'CA',
    'ca-ES',
    '../ca',
    '%zz',
    '%00',
    '//evil.example',
    'ca%0D%0AX:1',
  ])
    it(`@id:public-site-841-4 a language we do not have (${bad}) counts as absent`, async () => {
      expect(await langOf(`/docs/settings?lang=${bad}`, { acceptLanguage: 'es' })).toBe('es')

      const sent = await help(`/docs/structure/unit?lang=${bad}`, { acceptLanguage: 'es' })
      expect(sent.headers.get('Location')).toBe('/docs/structure')
    })
})

// Whatever is asked, the Location is the constant.
async function expectSentTo(path: string, to: (typeof PAGES)[number]) {
  for (const asked of [{}, { acceptLanguage: 'ca', cookie: `${COOKIE}=es` }]) {
    const response = await help(path, asked)

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(to)
  }
}

describe('@id:public-site-673-2 a key with no guide of its own goes up to the nearest one', () => {
  for (const key of ['structure/unit', 'structure/unit/access', 'structure/', 'structure/%zz'])
    it(`/docs/${key} redirects to /docs/structure`, () =>
      expectSentTo(`/docs/${key}`, '/docs/structure'))

  // Each role is a tab on a phone, with a key of its own.
  for (const key of ['roles/admin', 'roles/owner', 'roles/member', 'roles/viewer'])
    it(`@id:public-site-779-2 /docs/${key} redirects to /docs/roles`, () =>
      expectSentTo(`/docs/${key}`, '/docs/roles'))
})

describe('@id:public-site-438-2 @id:public-site-673-3 a key with no guide above leads to the help’s home', () => {
  for (const key of [
    'companies',
    // Starts as a guide's, and is another word.
    'structures',
    'companies/structure',
    'companies/new',
    'companies/new/',
    // Starts as the backoffice's, and is not one.
    'bogus',
    'board',
  ])
    it(`/docs/${key} redirects to /docs`, () => expectSentTo(`/docs/${key}`, '/docs'))
})

describe('the address of the changelog', () => {
  it('@id:public-site-439-1 with a slash at the end, it leads to the page', () =>
    expectSentTo('/docs/changelog/', '/docs/changelog'))

  it('@id:public-site-439-4 leads to the help’s home in a build with no published entry', async () => {
    // The tests' build has the page, so the real assets are asked for one that was never built.
    const ASSETS = {
      fetch: (request: Request) =>
        env.ASSETS.fetch(new Request(request.url.replace('/changelog/', '/not-built/'), request)),
    }

    const response = await app.request(`${ORIGIN}/docs/changelog`, {}, { ...env, ASSETS })

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('/docs')
  })
})

describe('@id:public-site-438-3 every key of the backoffice leads to its page', () => {
  for (const key of ['companies', 'structure/unit', 'a/b/c/d', 'ca%C3%B1%C3%B3n'])
    it(`/docs/bo/${key} redirects to /docs/bo`, () => expectSentTo(`/docs/bo/${key}`, '/docs/bo'))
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
  ['a query', 'companies?next=https://evil.example&url=//evil.example'],
  ['a very long key', 'a'.repeat(8000)],
] as const

describe('@id:public-site-438-4 only keys, never an address from outside', () => {
  for (const [what, key] of HOSTILE) {
    it(`${what} under /docs/ redirects to /docs`, () => expectSentTo(`/docs/${key}`, '/docs'))
    it(`${what} under /docs/bo/ redirects to /docs/bo`, () =>
      expectSentTo(`/docs/bo/${key}`, '/docs/bo'))
  }
})
