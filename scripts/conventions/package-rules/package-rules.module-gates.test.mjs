import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moduleExportKeyErrors, moduleGateErrors } from './package-rules.mjs'

const pkg = (exports) => ({
  path: 'modules/_core/package.json',
  text: JSON.stringify({ name: '@workampo/core', exports }),
})

test("a module's export keys are its layer gates, each the key's path under src/", () => {
  assert.deepEqual(
    moduleExportKeyErrors(
      pkg({
        './domain': './src/domain.ts',
        './server': './src/server.ts',
        './server/testing': './src/server/testing.ts',
        './app/use-cases': './src/app/use-cases.ts',
        './app/web': './src/app/web.ts',
      }),
    ),
    [],
  )
  // One entry per file, a gate per domain and a gate somewhere else are all refused.
  assert.equal(
    moduleExportKeyErrors(pkg({ './app/web/route-tree': './src/app/web/route-tree.ts' })).length,
    1,
  )
  assert.equal(
    moduleExportKeyErrors(pkg({ './server/access': './src/server/access.ts' })).length,
    1,
  )
  assert.equal(moduleExportKeyErrors(pkg({ './app/web': './src/app/web/web.ts' })).length, 1)
  assert.equal(moduleExportKeyErrors(pkg({ './app/web': './src/app/web.tsx' })).length, 1)
  // Packages keep their own entries.
  assert.deepEqual(
    moduleExportKeyErrors({
      path: 'packages/ui/package.json',
      text: JSON.stringify({ exports: { './forms': './src/forms/forms.ts' } }),
    }),
    [],
  )
})

test('a gate only re-exports the names it lists', () => {
  const gate = (text) => moduleGateErrors({ path: 'modules/_core/src/server.ts', text })

  assert.deepEqual(
    gate(
      [
        '// The server/ gate.',
        "export { coreApi } from './server/use-cases/contract'",
        "export { type AppEnv, parseCoreEnv } from './server/use-cases/env'",
        "export type { Bindings } from './server/use-cases/env'",
        'export {',
        '  requireMember,',
        '  requireSession,',
        "} from './server/use-cases/access/require-session.middleware'",
      ].join('\n'),
    ),
    [],
  )
  assert.equal(gate("export * from './server/use-cases/env'").length, 1)
  assert.equal(gate("export * as env from './server/use-cases/env'").length, 1)
  assert.equal(gate('export const x = 1').length, 1)
  assert.equal(gate("import { y } from './y'\nexport { y }").length, 1)
  assert.equal(
    moduleGateErrors({ path: 'modules/_core/src/server/testing.ts', text: 'export const x = 1' })
      .length,
    1,
  )
  // Only gate files: the rest of the module is left to the other rules.
  assert.deepEqual(
    moduleGateErrors({
      path: 'modules/_core/src/server/use-cases/env.ts',
      text: 'export const x = 1',
    }),
    [],
  )
})
