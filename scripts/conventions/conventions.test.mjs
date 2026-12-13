import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  databaseBindingErrors,
  providerHostErrors,
  rawEnvErrors,
  routerErrors,
} from './api-rules.mjs'
import { conventionErrors } from './conventions.mjs'
import { componentExportErrors, fileLengthErrors, privateComponentErrors } from './file-rules.mjs'
import {
  exportPatternErrors,
  moduleExportKeyErrors,
  reexportErrors,
  selfImportErrors,
} from './package-rules.mjs'
import * as rules from './structure-rules.mjs'
import { arbitraryValueErrors, handwrittenTextErrors, pageClassErrors } from './web-rules.mjs'

const DOMAINS = ['access']

test('src/ holds only _shared/, domains and the files that gather them', () => {
  const ok = [
    'apps/api/src/access/access.router.ts',
    'apps/api/src/_shared/env.ts',
    'apps/api/src/index.ts',
    'apps/api/src/index.int.test.ts',
    'apps/api/src/index.routes.int.test.ts',
    'apps/api/src/index.test-support.ts',
    'apps/web/src/route-tree.ts',
    'modules/_core/src/app/web/menu.tsx',
    'packages/i18n/src/load-namespace.ts',
    'packages/ui/src/styles/tokens.css',
  ]
  const bad = [
    'apps/api/src/helpers/x.ts',
    'apps/web/src/utils.ts',
    'apps/api/src/helpers.routes.int.test.ts',
  ]

  assert.deepEqual(rules.srcLayoutErrors({ files: ok, domains: DOMAINS }), [])
  assert.equal(rules.srcLayoutErrors({ files: bad, domains: DOMAINS }).length, 3)
})

test('a folder with more than 8 code files fails; tests do not count', () => {
  const folder = (dir, { count, suffix = '.ts' }) =>
    Array.from({ length: count }, (_, i) => `${dir}/f${i}${suffix}`)

  assert.deepEqual(
    rules.folderSizeErrors([
      ...folder('a', { count: 8 }),
      ...folder('a', { count: 5, suffix: '.test.ts' }),
    ]),
    [],
  )
  assert.match(rules.folderSizeErrors(folder('b', { count: 9 }))[0], /^b\/: 9 code files/)
  const checks = rules.folderSizeErrors(folder('scripts/checks', { count: 14, suffix: '.mjs' }))
  assert.equal(checks.length, 1)
  assert.match(checks[0], /^scripts\/checks\/: 14 code files/)
})

test('an app-core hook folder needs its API use case twin; hooks at the domain root are exempt', () => {
  const app = 'modules/_core/src/app/use-cases'
  const api = 'modules/_core/src/server/use-cases'

  assert.equal(
    rules.hookMirrorErrors([`${app}/companies/creation/new-company/new-company.hook.ts`]).length,
    1,
  )
  assert.deepEqual(
    rules.hookMirrorErrors([
      `${app}/companies/creation/create-company/create-company.hook.ts`,
      `${api}/companies/creation/create-company/create-company.route.ts`,
    ]),
    [],
  )
  assert.equal(
    rules.hookMirrorErrors([
      `${app}/access/sign-in/sign-in-page.hook.ts`,
      `${api}/access/sign-in/sign-in.router.ts`,
    ]).length,
    1,
  )
  assert.deepEqual(rules.hookMirrorErrors([`${app}/access/me.hook.ts`]), [])
  assert.deepEqual(
    rules.hookMirrorErrors([`${app}/companies/creation/new-company/new-company.hook.test.ts`]),
    [],
  )
})

test('repos live only in _repo/ and API clients only in _api/, in _shared/ too', () => {
  assert.equal(rules.layerFolderErrors(['apps/api/src/access/data/member.d1.repo.ts']).length, 1)
  assert.deepEqual(rules.layerFolderErrors(['apps/api/src/access/_repo/member.d1.repo.ts']), [])
  assert.equal(
    rules.layerFolderErrors(['modules/_core/src/app/use-cases/access/data/me.api.ts']).length,
    1,
  )
  assert.equal(
    rules.layerFolderErrors(['modules/_core/src/app/use-cases/access/data/me.api.test.ts']).length,
    1,
  )
  assert.deepEqual(
    rules.layerFolderErrors([
      'modules/_core/src/app/use-cases/access/_api/me.api.ts',
      'modules/_core/src/app/use-cases/access/_api/me.api.test.ts',
    ]),
    [],
  )
  const inShared = 'apps/api/src/_shared/rate-limit/rate-limit.d1.repo.ts'
  assert.equal(rules.layerFolderErrors([inShared]).length, 1)
})

test('a router only chains .route()', () => {
  const path = 'apps/api/src/access/access.router.ts'

  assert.deepEqual(routerErrors({ path, text: "new Hono().route('/', x)" }), [])
  assert.equal(routerErrors({ path, text: "new Hono().get('/me', h)" }).length, 1)
  assert.equal(routerErrors({ path, text: "new Hono().options('/me', h)" }).length, 1)
})

test('c.env variables are read only in env.ts and the deploy metadata; passing c.env is fine', () => {
  const path = 'apps/api/src/access/session/me/me.route.ts'

  assert.deepEqual(rawEnvErrors({ path, text: 'readMe(c.env, id)' }), [])
  assert.equal(rawEnvErrors({ path, text: 'if (c.env.RATE_LIMIT_WINDOW_SECONDS)' }).length, 1)
  assert.equal(rawEnvErrors({ path, text: 'const { APP_VERSION } = c.env' }).length, 1)
  assert.deepEqual(rawEnvErrors({ path: 'apps/api/src/index.ts', text: 'c.env.ENVIRONMENT' }), [])
})

// Ticket 225: after the move these rules matched no file and stayed green; a module's layers count.
test('the API and view rules reach the layers of a module', () => {
  const route = 'modules/_core/src/server/use-cases/access/session/me/me.route.ts'
  const page = 'modules/_core/src/app/web/access/sign-in/login/login.page.tsx'

  assert.equal(
    rawEnvErrors({ path: route, text: 'if (c.env.RATE_LIMIT_WINDOW_SECONDS)' }).length,
    1,
  )
  assert.equal(databaseBindingErrors({ path: route, text: 'db.batch([a])' }).length, 1)
  assert.equal(handwrittenTextErrors({ path: page, text: '<Text>Sign in</Text>' }).length, 1)
  assert.equal(pageClassErrors({ path: page, text: '<form className="flex">' }).length, 1)
})

test('database bindings and batch() only in repos', () => {
  const logic = 'apps/api/src/access/sign-in/complete-sign-in.logic.ts'

  assert.equal(databaseBindingErrors({ path: logic, text: 'env.DB_GLOBAL.prepare(sql)' }).length, 1)
  assert.equal(databaseBindingErrors({ path: logic, text: 'db.batch([a])' }).length, 1)
  assert.deepEqual(
    databaseBindingErrors({
      path: 'apps/api/src/access/_repo/sign-in.d1.repo.ts',
      text: 'db.batch([a])',
    }),
    [],
  )
  const support = 'modules/_core/src/server/use-cases/x/x.test-support.ts'
  assert.deepEqual(databaseBindingErrors({ path: support, text: 'env.DB_GLOBAL' }), [])
})

test("a provider's host is named only in its adapter", () => {
  const text = "fetch('https://api.workos.com/user_management')"

  assert.deepEqual(
    providerHostErrors({
      path: 'modules/_core/src/server/use-cases/_shared/identity/workos-provider.ts',
      text,
    }),
    [],
  )
  assert.equal(providerHostErrors({ path: 'apps/api/src/access/x.logic.ts', text }).length, 1)
})

test('pages carry no handwritten texts, arbitrary values or classes of their own', () => {
  const path = 'apps/web/src/access/sign-in/login/login.page.tsx'

  assert.deepEqual(handwrittenTextErrors({ path, text: "<Text>{t('login.title')}</Text>" }), [])
  assert.deepEqual(handwrittenTextErrors({ path, text: 'const f = (r: Response) => <A />' }), [])
  assert.equal(handwrittenTextErrors({ path, text: '<Text>Sign in</Text>' }).length, 1)
  assert.equal(handwrittenTextErrors({ path, text: '<Text>Sign in (code)</Text>' }).length, 1)
  assert.equal(arbitraryValueErrors({ path, text: '<a class="text-[13px]">' }).length, 1)
  assert.deepEqual(arbitraryValueErrors({ path, text: 'const xs = list[0]' }), [])
  assert.equal(pageClassErrors({ path, text: '<form className="flex">' }).length, 1)
  assert.deepEqual(
    pageClassErrors({ path, text: "<a className={buttonClassName({ variant: 'secondary' })}>" }),
    [],
  )
})

test('exports name each entry, and only family entries and the contract re-export', () => {
  const pkg = (exports) => ({ path: 'packages/x/package.json', text: JSON.stringify({ exports }) })

  assert.deepEqual(exportPatternErrors(pkg({ './a': './src/a.ts' })), [])
  assert.equal(exportPatternErrors(pkg({ './*': './src/*.ts' })).length, 1)
  assert.deepEqual(
    reexportErrors({
      path: 'packages/ui/src/forms/forms.ts',
      text: "export { Form } from './form'",
    }),
    [],
  )
  assert.equal(
    reexportErrors({
      path: 'modules/_core/src/app/use-cases/access/x.ts',
      text: "export { y } from './y'",
    }).length,
    1,
  )
  assert.equal(
    reexportErrors({
      path: 'modules/_core/src/app/use-cases/access/x.ts',
      text: "export * as y from './y'",
    }).length,
    1,
  )
})

test("a module's export keys are their paths under src/, and the module never imports itself", () => {
  const pkg = (exports) => ({
    path: 'modules/_core/package.json',
    text: JSON.stringify({ name: '@workampo/core', exports }),
  })

  assert.deepEqual(
    moduleExportKeyErrors(pkg({ './app/web/route-tree': './src/app/web/route-tree.ts' })),
    [],
  )
  assert.equal(
    moduleExportKeyErrors(pkg({ './client/errors': './src/app/use-cases/_shared/error-key.ts' }))
      .length,
    1,
  )

  const texts = {
    'modules/_core/package.json': pkg({}).text,
    'modules/_core/src/app/web/a.tsx': "import { x } from '@workampo/core/domain/errors'",
    'modules/_core/src/app/web/b.ts': "import { x } from '#domain/errors'",
    'modules/_core/src/app/web/c.ts': "const m = await import('@workampo/core/app/web/route-tree')",
    'modules/_core/src/app/web/d.test.ts': "vi.mock('@workampo/core/domain/errors')",
    'apps/web/src/main.tsx': "import { x } from '@workampo/core/domain/errors'",
  }
  const errors = selfImportErrors({ files: Object.keys(texts), read: (path) => texts[path] })

  assert.deepEqual(
    errors.map((error) => error.split(':')[0]),
    [
      'modules/_core/src/app/web/a.tsx',
      'modules/_core/src/app/web/c.ts',
      'modules/_core/src/app/web/d.test.ts',
    ],
  )
})

test('the whole run gathers every rule', () => {
  const texts = { 'apps/api/src/access/access.router.ts': "x.get('/a', h)" }
  const errors = conventionErrors({
    files: Object.keys(texts),
    read: (path) => texts[path],
    domains: DOMAINS,
  })

  assert.equal(errors.length, 1)
})

const lines = (count) => Array.from({ length: count }, (_, i) => `const a${i} = ${i}`).join('\n')

test('a code file of apps, modules, packages or scripts has at most 200 lines', () => {
  const path = 'modules/_core/src/app/web/_shared/toast/toast.tsx'

  assert.deepEqual(fileLengthErrors({ path, text: lines(200) }), [])
  const errors = fileLengthErrors({ path, text: lines(201) })
  assert.equal(errors.length, 1)
  assert.ok(errors[0].startsWith(path))
  assert.deepEqual(fileLengthErrors({ path, text: `${lines(200)}\n` }), [])
  assert.deepEqual(fileLengthErrors({ path: 'apps/web/e2e/a.e2e.ts', text: lines(300) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'packages/x/src/a.contract.ts', text: lines(300) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'apps/web/src/a.test.tsx', text: lines(300) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'packages/ui/src/env.d.ts', text: lines(300) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'scripts/x/y.test.mjs', text: lines(300) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'scripts/x/y.d.ts', text: lines(300) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'scripts/x/y.mjs', text: lines(200) }), [])
  assert.deepEqual(fileLengthErrors({ path: 'scripts/x/y.mjs', text: `${lines(200)}\n` }), [])
  const scriptErrors = fileLengthErrors({
    path: 'scripts/conventions/conventions.mjs',
    text: lines(300),
  })
  assert.equal(scriptErrors.length, 1)
  assert.ok(scriptErrors[0].startsWith('scripts/conventions/conventions.mjs'))
})

test('a .tsx exports one component; a ui family may export more', () => {
  const two = 'export function A() {}\nexport const B = () => null'

  const path = 'modules/_core/src/app/web/_shared/x/x.tsx'
  assert.equal(componentExportErrors({ path, text: two }).length, 1)
  assert.ok(componentExportErrors({ path, text: two })[0].startsWith(path))
  assert.deepEqual(
    componentExportErrors({
      path,
      text: 'export function A() {}\nexport function useA() {}\nexport type T = 1\nexport const LIMIT = 3',
    }),
    [],
  )

  const family = 'export function MenuRadioGroup() {}\nexport function MenuRadioItem() {}'
  assert.deepEqual(
    componentExportErrors({ path: 'packages/ui/src/overlays/menu/menu-radio.tsx', text: family }),
    [],
  )
  const outside = 'export function CardList() {}\nexport function ListRowLink() {}'
  assert.equal(
    componentExportErrors({ path: 'packages/ui/src/content/list-row.tsx', text: outside }).length,
    1,
  )
  assert.equal(
    componentExportErrors({ path: 'apps/web/src/menu-radio.tsx', text: family }).length,
    1,
  )
})

test('a .tsx has at most two components that are not exported; icons count', () => {
  const path = 'packages/ui/src/layout/x.tsx'
  const helpers = 'function format() {}\nconst LIMIT = 3\nconst helper = () => 1'

  const three = `function A() {}\nfunction B() {}\nfunction CloseIcon() {}\n${helpers}`
  assert.equal(privateComponentErrors({ path, text: three }).length, 1)
  assert.ok(privateComponentErrors({ path, text: three })[0].startsWith(path))
  assert.deepEqual(
    privateComponentErrors({
      path,
      text: `function A() {}\nfunction CloseIcon() {}\nexport function C() {}\n${helpers}`,
    }),
    [],
  )

  const arrows =
    'const A = () => null\nconst B = memo(() => null)\nconst C = forwardRef(() => null)'
  assert.equal(privateComponentErrors({ path, text: `${arrows}\n${helpers}` }).length, 1)
  assert.deepEqual(
    privateComponentErrors({
      path,
      text: `const A = () => null\nconst B = memo(() => null)\n${helpers}`,
    }),
    [],
  )
})

test('a component exported through a list is not private', () => {
  const path = 'packages/ui/src/layout/x.tsx'
  const three = 'function Panel() {}\nfunction LeafA() {}\nfunction LeafB() {}\n'
  assert.deepEqual(privateComponentErrors({ path, text: `${three}export {\n  Panel,\n}\n` }), [])
  assert.deepEqual(
    privateComponentErrors({
      path,
      text: `${three}export {\n  type Props,\n  Panel as Alias,\n}\n`,
    }),
    [],
  )
  const four = `${three}function LeafC() {}\nexport { LeafC }\n`
  assert.equal(privateComponentErrors({ path, text: four }).length, 1)
})

test('a component exported as default counts as exported, not private', () => {
  const path = 'modules/_core/src/app/web/x.tsx'
  const text =
    'function Panel() {}\nfunction Other() {}\nexport { Panel as default }\nexport function Extra() {}\n'
  const errors = componentExportErrors({ path, text })
  assert.equal(errors.length, 1)
  assert.ok(errors[0].includes('exports 2 components (Extra, Panel)'))
  assert.deepEqual(privateComponentErrors({ path, text }), [])
})

test('rules 2 and 3 skip scripts/ and test files', () => {
  const two = 'export function A() {}\nexport function B() {}'
  const three = 'function A() {}\nfunction B() {}\nfunction C() {}'

  for (const path of ['scripts/x/x.tsx', 'apps/web/src/x.test.tsx']) {
    assert.deepEqual(componentExportErrors({ path, text: two }), [])
    assert.deepEqual(privateComponentErrors({ path, text: three }), [])
  }
})

test('the whole run reports rules 1 to 3', () => {
  const texts = {
    'apps/web/src/_shared/long.ts': lines(201),
    'apps/web/src/_shared/two.tsx': 'export function A() {}\nexport function B() {}',
    'apps/web/src/_shared/three.tsx': 'function A() {}\nfunction B() {}\nfunction C() {}',
  }
  const errors = conventionErrors({
    files: Object.keys(texts),
    read: (path) => texts[path],
    domains: DOMAINS,
  })

  for (const path of Object.keys(texts)) {
    assert.equal(errors.filter((error) => error.startsWith(path)).length, 1, path)
  }
})
