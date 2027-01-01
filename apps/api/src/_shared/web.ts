import { HELP_GUIDES, LEGAL_TEXTS, nearestGuide } from '@workampo/core/domain'
import { type AppEnv, accountLanguage } from '@workampo/core/server'
import { LANGUAGE_COOKIE, LANGUAGE_PARAM, type Language } from '@workampo/i18n'
import { isLanguage, resolveLanguage } from '@workampo/i18n/resolve-language'
import type { Context, Hono } from 'hono'
import { getCookie } from 'hono/cookie'

// worKampo's own web (apps/marketing) at the addresses that name no language: the page is shown in the
// visitor's (ADR-0047). Each language's own address, such as /es/, is a static file that never reaches
// the Worker.
export function mountWeb(app: Hono<AppEnv>) {
  app.get('/', (c) =>
    webPage(c.env, {
      request: c.req.raw,
      path: '',
      language: resolveLanguage(c.req.header('Accept-Language')),
      vary: 'Accept-Language',
    }),
  )

  // A key of the app leads to its nearest published guide or, with none, to the help's home; the backoffice's,
  // to its one page (ADR-0025). Where to is always one of ours, never what was asked: no key leads out of the web.
  // Only the language goes on, and only one we have.
  app.get('/docs', (c) => personPage(c, 'docs/'))
  app.get('/docs/bo', (c) => personPage(c, 'docs/bo/'))
  app.get('/docs/bo/*', (c) => toHelp(c, '/docs/bo'))
  // Built only when there is news to publish (ADR-0086); until then it is one more key with no guide.
  app.get('/docs/changelog', async (c) => {
    const page = await personPage(c, 'docs/changelog/')

    return page.status === 404 ? toHelp(c, '/docs') : page
  })
  app.get('/docs/changelog/', (c) => toHelp(c, '/docs/changelog'))
  for (const { key } of HELP_GUIDES) app.get(`/docs/${key}`, (c) => personPage(c, `docs/${key}/`))
  app.get('/docs/*', (c) => {
    const guide = nearestGuide(c.req.path.slice('/docs/'.length), HELP_GUIDES)

    return toHelp(c, guide ? `/docs/${guide}` : '/docs')
  })

  // A text that this build does not publish has no page, so its address answers 404, as any other under /legal/.
  for (const key of LEGAL_TEXTS) {
    app.get(`/legal/${key}`, (c) => personPage(c, `legal/${key}/`))
    app.get(`/legal/${key}/`, (c) => c.redirect(`/legal/${key}`))
  }
  app.get('/legal/*', (c) => noLegalPage(c.env, c.req.url))

  app.get('/invite/*', (c) => invitePage(c.env, c.req.url))
}

// A 404 at an address of ours, not the visitor's: the assets would redirect a badly written one to its clean form.
function noLegalPage(env: AppEnv['Bindings'], url: string) {
  return env.ASSETS.fetch(new URL('/legal/', url))
}

// The app at the link of an invitation. The address is the way into a company, so no page it leads to learns it, and no
// cache nor search engine keeps it.
async function invitePage(env: AppEnv['Bindings'], url: string) {
  const page = await env.ASSETS.fetch(new Request(new URL('/spa', url)))
  const response = new Response(page.body, page)
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('X-Robots-Tag', 'noindex')

  return response
}

// The language the address asks for, when it is one of ours: the one the app shows.
function askedLanguage(c: Context<AppEnv>) {
  const asked = c.req.query(LANGUAGE_PARAM)

  return asked && isLanguage(asked) ? asked : undefined
}

function toHelp(c: Context<AppEnv>, path: string) {
  const language = askedLanguage(c)

  return c.redirect(language ? `${path}?${LANGUAGE_PARAM}=${language}` : path)
}

// The address's language, then the account's with a session (the person, 2026-12-25), then the one chosen
// before signing in, then the browser's. No cache may keep it for anyone else: the browser asks again every time.
async function personPage(c: Context<AppEnv>, path: string) {
  const chosen = getCookie(c, LANGUAGE_COOKIE)
  const language =
    askedLanguage(c) ??
    (await accountLanguage(c)) ??
    (chosen && isLanguage(chosen) ? chosen : resolveLanguage(c.req.header('Accept-Language')))
  const response = await webPage(c.env, {
    request: c.req.raw,
    path,
    language,
    vary: 'Accept-Language, Cookie',
  })
  response.headers.set('Cache-Control', 'private, no-cache')

  return response
}

async function webPage(
  env: AppEnv['Bindings'],
  {
    request,
    path,
    language,
    vary,
  }: { request: Request; path: string; language: Language; vary: string },
) {
  const url = new URL(`/${language}/${path}`, request.url)
  const page = await env.ASSETS.fetch(new Request(url, request))
  const response = new Response(page.body, page)
  response.headers.append('Vary', vary)

  return response
}
