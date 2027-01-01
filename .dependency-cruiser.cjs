/** Architecture rules from ADR-0098 and ADR-0057. */

// A module's layer gates (ADR-0097), the same list as MODULE_GATES in scripts/conventions/package-rules.mjs.
// Each is the file src/<gate>.ts, beside its layer's folder (src/server.ts beside src/server/), and counts
// as part of that layer: a rule that names a layer as a target matches its folder or its gate, (/|\.ts$).
const GATES = ['domain', 'i18n', 'server', 'server/testing', 'app/use-cases', 'app/web', 'app/bo']
// The layer whose folder a gate re-exports from: server/testing's is server/.
const GATE_LAYERS = [...new Set(GATES.map((gate) => gate.replace(/\/testing$/, '')))]

// The folder of a page, <domain>/<feature>/<page>, in the web. A _shared/ in its place is the feature's.
const PAGE_FOLDER =
  '(?:apps/web/src|modules/[^/]+/src/app/(?:web|bo))/[^_/][^/]*/[^_/][^/]*/[^_/][^/]*'

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'packages-and-modules-not-from-apps',
      comment: 'The apps mount the modules, never the reverse, not even as types (ADR-0097).',
      severity: 'error',
      from: { path: '^(packages|modules)/' },
      to: { path: '^apps/' },
    },
    {
      name: 'packages-not-from-modules',
      comment: 'packages/ has no business: it never imports a module (ADR-0097).',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^modules/' },
    },
    {
      name: 'app-not-from-server',
      comment:
        "The SPA and a module's app/ never bundle server code, nor its gate: from server/ only the contract's types (ADR-0097).",
      severity: 'error',
      from: { path: ['^(apps/web/src|modules/[^/]+/src/app)/', '^apps/bo/src/main\\.tsx$'] },
      to: { path: '^modules/[^/]+/src/server(/|\\.ts$)', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'app-types-only-from-the-contract',
      comment:
        'Even as types, app/ knows of server/ only the contract; the server/ gate lists more than the contract, so not it (ADR-0097).',
      severity: 'error',
      from: { path: ['^(apps/web/src|modules/[^/]+/src/app)/', '^apps/bo/src/main\\.tsx$'] },
      to: {
        path: '^modules/[^/]+/src/server(/|\\.ts$)',
        pathNot: '^modules/[^/]+/src/server/use-cases/contract\\.ts$',
      },
    },
    {
      name: 'server-not-from-app',
      comment: "A module's server/ runs in the Worker and never imports its app/ (ADR-0097).",
      severity: 'error',
      from: { path: '^modules/[^/]+/src/server/' },
      to: { path: '^modules/[^/]+/src/app/' },
    },
    {
      name: 'i18n-not-from-server-or-app',
      comment: "A module's texts serve both sides and depend on neither (ADR-0097).",
      severity: 'error',
      from: { path: '^modules/[^/]+/src/i18n/' },
      to: { path: '^modules/[^/]+/src/(server|app)(/|\\.ts$)' },
    },
    {
      name: 'use-cases-not-from-views',
      comment:
        'app/use-cases/ is shared by the web, the backoffice and the mobile app: it imports none of them (ADR-0097).',
      severity: 'error',
      from: { path: '^modules/[^/]+/src/app/use-cases/' },
      // Its own layer's gate, app/use-cases, is allowed; app/web's gate is a view.
      to: { path: '^modules/[^/]+/src/app/(?!use-cases(/|\\.ts$))' },
    },
    {
      name: 'client-has-no-dom',
      comment:
        'modules/_core/src/app/use-cases is shared with the mobile app: no react-dom, nothing of apps/web nor apps/bo (ADR-0057).',
      severity: 'error',
      from: { path: '^modules/_core/src/app/use-cases/', pathNot: '\\.test\\.ts$' },
      // Nor the router: the mobile app has its own navigation.
      to: {
        path: [
          '(^|node_modules/)react-dom(/|$)',
          '(^|node_modules/)@tanstack/react-router(/|$)',
          '^apps/(web|bo)/',
        ],
      },
    },
    {
      name: 'domain-is-pure',
      comment: "A module's domain/ has no I/O and no frameworks (D57).",
      severity: 'error',
      from: { path: '^modules/[^/]+/src/domain/' },
      to: {
        // Unresolved specifiers keep their bare name, so match both forms.
        path: ['^apps/', '(^|node_modules/)(hono|drizzle-orm|react|react-dom)(/|$)'],
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'domain-imports-no-layer',
      comment:
        'Every layer of a module uses its domain/; domain/ uses none of them, not even as types (ADR-0097).',
      severity: 'error',
      from: { path: '^modules/[^/]+/src/domain/' },
      to: { path: '^modules/[^/]+/src/(server|app|i18n)(/|\\.ts$)' },
    },
    {
      name: 'shared-not-from-domains',
      comment:
        'Everything in src/ is a domain except _shared/, which imports no domain (ADR-0098).',
      severity: 'error',
      from: { path: '^(apps|packages)/[^/]+/src/_shared/' },
      // packages/ui's folders are component families, not domains.
      to: { path: '^(apps|packages)/[^/]+/src/[^_][^/]*/', pathNot: '^packages/ui/' },
    },
    {
      name: 'no-domain-internals',
      comment:
        "A domain only uses the top-level files of another domain; in packages/, whose domains are families of pieces, also a piece's own file and the files of the domain's _shared/ (ADR-0098, ADR-0106).",
      severity: 'error',
      from: { path: '^(apps|packages)/([^/]+)/src/([^_/][^/]*)/' },
      to: {
        path: '^$1/$2/src/[^_/][^/]*/.+/',
        pathNot: [
          '^$1/$2/src/$3/',
          '^packages/$2/src/[^_/][^/]*/(?:_shared/[^/]+|([^/]+)/\\1\\.tsx?)$',
        ],
      },
    },
    {
      name: 'shared-not-from-domains-in-a-module',
      comment: "A module layer's _shared/ imports no domain of that layer (ADR-0098, ADR-0097).",
      severity: 'error',
      from: { path: '^modules/([^/]+)/src/(domain|i18n|server/[^/]+|app/[^/]+)/_shared/' },
      to: { path: '^modules/$1/src/$2/[^_][^/]*/' },
    },
    {
      name: 'no-domain-internals-in-a-module',
      comment:
        'Inside a module layer a domain only uses the top-level files of another (ADR-0098).',
      severity: 'error',
      from: { path: '^modules/([^/]+)/src/(domain|i18n|server/[^/]+|app/[^/]+)/([^_/][^/]*)/' },
      to: { path: '^modules/$1/src/$2/[^_/][^/]*/.+/', pathNot: '^modules/$1/src/$2/$3/' },
    },
    {
      name: 'repos-of-own-domain-or-shared',
      comment:
        'A domain of use-cases/ imports only the repos of its own _repo/ and of _shared/_repo/ (ADR-0098).',
      severity: 'error',
      from: { path: '^modules/([^/]+)/src/server/use-cases/([^/]+)/' },
      to: {
        path: '\\.repo\\.ts$',
        pathNot: '^modules/$1/src/server/use-cases/($2|_shared)/_repo/',
      },
    },
    {
      name: 'identity-provider-seam',
      comment:
        'Only access/identity/ picks and uses an identity provider implementation (ADR-0100).',
      severity: 'error',
      // Tests and their helpers may use the fake's fixed fixtures.
      from: {
        pathNot: [
          '^modules/_core/src/server/use-cases/access/identity/',
          '^modules/_core/src/server/use-cases/access/access\\.test-support\\.ts$',
          '^modules/_core/src/server/use-cases/access/staff/staff\\.test-support\\.ts$',
          // The server/testing gate, which no-tests-in-production keeps out of production code.
          '^modules/_core/src/server/testing\\.ts$',
          '^apps/api/test/',
          '\\.test\\.tsx?$',
        ],
      },
      // A provider's own folder (workos-provider/) or a file of the identity's _shared/ (ADR-0106).
      to: {
        path: '^modules/_core/src/server/use-cases/access/identity/(?:_shared/)?(workos|fake)-',
      },
    },
    {
      name: 'error-tracking-seam',
      comment:
        'Only packages/server/src/sentry-error-tracking.ts imports a Sentry package (ADR-0098).',
      severity: 'error',
      from: { pathNot: '^packages/server/src/sentry-error-tracking\\.ts$' },
      to: { path: '(^|node_modules/)@sentry/' },
    },
    {
      name: 'pages-only-from-their-route',
      comment:
        'A page is imported only, lazily, by its own feature route file: anything else would pull it into its chunk (code conventions).',
      severity: 'error',
      // Only a feature's route file: the domain's only gathers routes.
      // The app/web gate too: re-exporting a page would put it in the entry chunk.
      from: {
        path: '^(apps/web/src/|modules/[^/]+/src/app/(?:web|bo)(/|\\.ts$))',
        pathNot: [
          '^(apps/web/src|modules/[^/]+/src/app/(?:web|bo))/[^/]+/[^/]+/[^/]+\\.route\\.ts$',
          '\\.test\\.tsx?$',
        ],
      },
      to: { path: '\\.page\\.tsx$', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'pages-loaded-lazily',
      comment: 'Even its own route file imports a page only with import() (ADR-0073 point 4).',
      severity: 'error',
      from: {
        path: '^(apps/web/src|modules/[^/]+/src/app/(?:web|bo))/',
        pathNot: '\\.test\\.tsx?$',
      },
      to: { path: '\\.page\\.tsx$', dynamic: false, dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'pages-only-from-their-own-route',
      severity: 'error',
      from: {
        path: '^((?:apps/web/src|modules/[^/]+/src/app/(?:web|bo))/[^/]+/[^/]+)/[^/]+\\.route\\.ts$',
      },
      to: {
        path: '\\.page\\.tsx$',
        pathNot: ['^$1/[^/]+\\.page\\.tsx$', '^$1/[^/]+/(?:_shared/)?[^/]+\\.page\\.tsx$'],
      },
    },
    {
      name: 'page-pieces-stay-in-their-page',
      comment:
        "A component inside a page's folder belongs to that page; shared ones move up a level (the person, 2026-11-24).",
      severity: 'error',
      // $1 is the page's folder the importer is in, empty outside any page; $2, the importer's own folder.
      from: { path: `^(?=(${PAGE_FOLDER}|))(.+)/[^/]+$`, pathNot: '\\.test\\.tsx?$' },
      to: {
        path: `^${PAGE_FOLDER}/.+\\.tsx$`,
        pathNot: [
          // A loose piece is its own folder's only, not even its feature route's.
          '^$2/[^/]+$',
          // One in a folder of the page (_shared/, a piece's own) is the whole page's.
          '^$1/.+/',
          // The rules above cover the pages themselves.
          '\\.page\\.tsx$',
        ],
      },
    },
    {
      name: 'pages-call-the-api-through-the-client',
      comment:
        "Pages and their pieces use hooks; only a module's app/use-cases/ talks to the API (the person, 2026-11-24).",
      severity: 'error',
      from: { path: '^(apps/web/src|modules/[^/]+/src/app/(?:web|bo))/' },
      to: { path: '(^|node_modules/)hono(/|$)' },
    },
    {
      name: 'only-api-files-use-the-client',
      comment:
        "In app/use-cases/ only the .api.ts files and the client's own module use hc (the person, 2026-11-24).",
      severity: 'error',
      from: {
        path: '^modules/_core/src/app/use-cases/',
        pathNot: ['\\.api\\.ts$', '/_shared/api-client\\.ts$', '/_shared/testing/'],
      },
      to: { path: '(^|node_modules/)hono/(dist/)?client' },
    },
    {
      name: 'provider-in-the-name',
      comment:
        'A file that uses a provider says so in its name, even when it is the only one (the person, 2026-11-24).',
      severity: 'error',
      from: { path: '^(apps|packages|modules)/', pathNot: ['(^|/|\\.)d1[-.]', '\\.test\\.ts$'] },
      // D1 is SQLite: its schema, its Drizzle dialect and its client (ADR-0077).
      to: {
        path: [
          '^packages/server/src/db/(?:_shared/)?d1-',
          '(^|node_modules/)drizzle-orm/(d1|sqlite-core)(/|$)',
          '^modules/[^/]+/src/server/db/schema/[^/]+\\.d1\\.ts$',
        ],
      },
    },
    {
      name: 'database-seam',
      comment:
        'Only repos and the D1 clients of packages/server/src/db/ touch Drizzle or the database client (ADR-0098).',
      severity: 'error',
      // packages/server/src/ is the platform the API's logic shares; only its db/ family is the client.
      from: {
        path: '^(apps/[^/]+/src|modules/[^/]+/src/server/use-cases|packages/server/src)/',
        pathNot: ['\\.repo\\.ts$', '^packages/server/src/db/'],
      },
      // What logic may know of the database: the neutral errors repos throw (ADR-0077) and the neutral
      // type of the bindings, GlobalDbEnv.
      to: {
        path: ['(^|node_modules/)drizzle-orm(/|$)', '^packages/server/src/db/'],
        pathNot: [
          '^packages/server/src/db/(?:_shared/)?[^/]+-error\\.ts$',
          '^packages/server/src/db/(?:_shared/)?global-db-env\\.ts$',
        ],
      },
    },
    {
      name: 'route-calls-logic-only',
      comment:
        "An endpoint's entry validates, calls its logic and answers; data belongs to the logic (the person, 2026-11-24).",
      severity: 'error',
      from: { path: '\\.route\\.ts$' },
      to: { path: '\\.repo\\.ts$' },
    },
    {
      name: 'logic-without-http',
      comment:
        'Logic knows no Hono: the entry turns the request into arguments (the person, 2026-11-24).',
      severity: 'error',
      from: { path: '\\.logic\\.ts$' },
      to: { path: '(^|node_modules/)hono(/|$)' },
    },
    {
      name: 'no-tests-in-production',
      comment:
        "Production code never imports a test, an e2e scenario, a contract suite (ADR-0029) or a module's server/testing gate (ADR-0097).",
      severity: 'error',
      from: {
        pathNot: [
          '\\.(test|e2e|contract)\\.tsx?$',
          '\\.test-support\\.tsx?$',
          '/_shared/testing/',
          '^packages/server/src/api-requests\\.ts$',
          '/e2e/',
          '/test/',
        ],
      },
      to: {
        path: [
          '\\.(test|e2e|contract)\\.tsx?$',
          '\\.test-support\\.tsx?$',
          '^modules/[^/]+/src/server/testing\\.ts$',
        ],
      },
    },
    {
      name: 'gates-only-from-outside',
      comment:
        "A module's layer gates are for the apps and the other modules; inside it, its # aliases and direct paths (ADR-0097).",
      severity: 'error',
      from: { path: '^modules/([^/]+)/' },
      to: { path: `^modules/$1/src/(${GATES.join('|')})\\.ts$` },
    },
    {
      name: 'gates-re-export-only-their-layer',
      comment:
        "A layer gate re-exports only its own layer's files: no other layer, module or package, so the layer rules above hold through it (ADR-0097).",
      severity: 'error',
      // $2 is the gate's layer; the lookahead keeps the match to the gate files themselves.
      from: {
        path: `^(?=modules/[^/]+/src/(?:${GATES.join('|')})\\.ts$)modules/([^/]+)/src/(${GATE_LAYERS.join('|')})(?:/testing)?\\.ts$`,
      },
      to: { pathNot: '^modules/$1/src/$2/' },
    },
    {
      name: 'gates-export-no-repos',
      comment:
        "A layer gate never re-exports a repo: another module would reach the module's data past repos-of-own-domain-or-shared; the Drizzle schema of server/db/ may go out (ADR-0097).",
      severity: 'error',
      from: { path: `^modules/[^/]+/src/(${GATES.join('|')})\\.ts$` },
      to: { path: '\\.repo\\.ts$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // node_modules stays visible (doNotFollow only), or the package rules would never match.
    // Only our own build output: a package's dist/ (hono's) must stay visible to the rules.
    exclude: { path: '(^|/)\\.wrangler/|^(apps|packages)/[^/]+/dist/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'default'] },
  },
}
