import ts from 'typescript'

// Rules of the API that are not imports, so dependency-cruiser cannot see them (ADR-0098, ADR-0077).

const API =
  /^(apps\/(?:api|bo)\/src|modules\/[^/]+\/src\/server\/use-cases|packages\/server\/src)\//
// The API's test requests, which the apps' tests import from packages/server.
const TEST_SUPPORT = ['packages/server/src/api-requests.ts']
const isTest = (path) =>
  /\.(test|int\.test|test-support)\.ts$|\/_shared\/testing\/|\/e2e\//.test(path) ||
  TEST_SUPPORT.includes(path)

// Each provider called over HTTP names its host only in its adapter.
const PROVIDER_HOSTS = {
  'api.workos.com': 'modules/_core/src/server/use-cases/access/identity/workos-',
}

// Only the deploy metadata is read from the raw bindings, so /health answers even when the
// configuration fails to parse; every other variable comes from the parsed env.
const RAW_ENV_READERS = [
  'packages/server/src/env/env.ts',
  'apps/api/src/index.ts',
  'apps/bo/src/index.ts',
  'packages/server/src/http/client-version/_shared/app-version-header.ts',
]

// A router only lists: methods live in the use cases' .route.ts.
export function routerErrors({ path, text }) {
  if (!/\.router\.ts$/.test(path)) return []
  const method = text.match(/\.(get|post|put|patch|delete|head|options|all|on)\(/)

  return method
    ? [`${path}: a router only chains .route(); .${method[1]}() belongs in a use case's .route.ts`]
    : []
}

// Reading a variable from c.env; passing c.env whole to the logic, for its databases, is fine.
export function rawEnvErrors({ path, text }) {
  if (!API.test(path) || isTest(path) || RAW_ENV_READERS.includes(path)) return []
  // Also `const { NAME } = c.env`.
  const read =
    text.match(/\bc\.env\.([A-Z][A-Z0-9_]*)/) ??
    text.match(/\{\s*([A-Z][A-Z0-9_]*)[^}]*\}\s*=\s*c\.env\b/)

  return read ? [`${path}: c.env.${read[1]} read outside env.ts; take it from c.var.env`] : []
}

// The database bindings and batch() only in repos and the D1 clients of packages/server/src/db/. The
// platform's other families (packages/server/src/) count as the API they serve.
const DATABASE_BINDING_SCOPE = /^packages\/server\/src\//
const DATABASE_BINDING_EXEMPT = /\.repo\.ts$|^packages\/server\/src\/db\//

export function databaseBindingErrors({ path, text }) {
  const inScope = API.test(path) || DATABASE_BINDING_SCOPE.test(path)
  if (!inScope || isTest(path) || DATABASE_BINDING_EXEMPT.test(path)) return []
  const use = text.match(/\benv\.(DB_[A-Z0-9_]+)|\.batch\(/)

  return use
    ? [
        `${path}: ${use[1] ? `env.${use[1]}` : 'batch()'} outside a repo; move the database access to a .repo.ts`,
      ]
    : []
}

// The D1Database type only in repos and the D1 clients of packages/server/src/db/, in any code file of
// apps, modules and packages; logic names GlobalDbEnv. _shared/rate-limit/ stays out on purpose: it is a
// critical path whose limit is built on D1 (ADR-0073), and a change of database redoes that logic too.
// It counts only at the root of an app's src/ or a module's use-cases/. The generated Worker types and
// the bindings of packages/server's tests are declarations, so they are out too. A module's db
// integration tests inspect its own database beside the schema, as _shared/db/ allowed before.
const DATABASE_TYPE_SCOPE = /^(apps|modules|packages)\/.*\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/
const DATABASE_TYPE_EXEMPT =
  /\.repo\.ts$|^packages\/server\/src\/db\/|^(apps\/[^/]+\/src|modules\/[^/]+\/src\/server\/use-cases)\/_shared\/rate-limit\/|^(apps\/api\/worker-configuration|packages\/server\/test\/env)\.d\.ts$|^modules\/[^/]+\/src\/server\/db\/[^/]+\.int\.test\.ts$/

export function databaseTypeErrors({ path, text }) {
  if (!DATABASE_TYPE_SCOPE.test(path) || DATABASE_TYPE_EXEMPT.test(path)) return []

  return /\bD1Database\b/.test(text)
    ? [
        `${path}: D1Database outside a repo; take GlobalDbEnv from @workampo/server/db/global-db-env`,
      ]
    : []
}

export function providerHostErrors({ path, text }) {
  if (!/^(apps|packages|modules)\//.test(path) || isTest(path)) return []

  return Object.entries(PROVIDER_HOSTS)
    .filter(([host, home]) => text.includes(host) && !path.startsWith(home))
    .map(([host, home]) => `${path}: ${host} is named only in its adapter (${home}*)`)
}

// A repo reads one database (ADR-0095): it never imports the schema of DB_GLOBAL (global.d1,
// global-memberships.d1) and the one of a shard (shard.d1) at once. Importing shardClient, a repo, is fine.
// The schema is imported through the #server alias or by a relative path, with or without extension.
// Only real import and export declarations count, as TypeScript reads them: not text in a comment or a
// string.
const schemaPath = (file) =>
  new RegExp(
    `^(?:#server\\/|(?:\\.{1,2}\\/)+(?:[\\w.-]+\\/)*?)db\\/schema\\/${file}\\.d1(?:\\.[cm]?[jt]s)?$`,
  )
const GLOBAL_SCHEMA = schemaPath('global[\\w-]*')
const SHARD_SCHEMA = schemaPath('shard[\\w-]*')

export function repoDatabaseErrors({ path, text }) {
  if (!/\.repo\.ts$/.test(path)) return []

  const imported = ts.preProcessFile(text, true, true).importedFiles.map(({ fileName }) => fileName)
  const imports = (schema) => imported.some((fileName) => schema.test(fileName))

  return imports(GLOBAL_SCHEMA) && imports(SHARD_SCHEMA)
    ? [
        `${path}: imports the global schema (global.d1) and the shard schema (shard.d1); a repo reads one database, split it in two repos (ADR-0095)`,
      ]
    : []
}
