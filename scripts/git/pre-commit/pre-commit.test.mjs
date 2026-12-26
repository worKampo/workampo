import assert from 'node:assert/strict'
import { test } from 'node:test'
import { limitLine, MAX_RELATED_TESTS } from '../related-tests/related-tests.mjs'
import { MAX_PATHS_LENGTH, preCommitSteps } from './pre-commit.mjs'

const names = (files, options) => preCommitSteps(files, options).map((step) => step.name)
const REPO = [
  'project.yaml',
  'conventions',
  'agent context paths',
  'docs and links',
  'i18n keys',
  'migration headers',
]

test('nothing staged runs nothing', () => {
  assert.deepEqual(preCommitSteps([]), [])
})

test('a docs-only commit runs only the repo checks: links, paths and the rest that read every file', () => {
  assert.deepEqual(names(['docs/process/cycle.md', 'AGENTS.md', 'docs/help/a.png']), REPO)
})

test('a commit in one workspace runs turbo filtered to what changed, biome on the staged files and depcruise on its code', () => {
  const steps = preCommitSteps(['packages/ui/src/button.tsx', 'packages/ui/src/button.css'], {
    exists: () => true,
  })
  const turbo = steps.find((step) => step.name.startsWith('typecheck'))
  assert.ok(turbo.args.includes('--filter=[HEAD]'))
  assert.ok(steps.find((step) => step.name === 'biome').args.includes('--staged'))
  assert.deepEqual(steps.find((step) => step.name === 'architecture rules').args, [
    'exec',
    'depcruise',
    'packages/ui/src/button.tsx',
  ])
  assert.ok(!names(['packages/ui/src/button.css']).includes('architecture rules'))
})

test('a scripts-only commit skips turbo and runs the tests of the touched script folders', () => {
  const steps = preCommitSteps(['scripts/work/pr/pr.mjs', 'scripts/git/pre-commit/pre-commit.mjs'])
  assert.ok(!steps.some((step) => step.name.startsWith('typecheck')))
  assert.deepEqual(steps.at(-1).args, [
    '--test',
    'scripts/git/**/*.test.mjs',
    'scripts/work/**/*.test.mjs',
  ])
})

test('scripts/lib is shared, so touching it runs every scripts test', () => {
  assert.deepEqual(preCommitSteps(['scripts/lib/x.mjs']).at(-1).args, [
    '--test',
    'scripts/**/*.test.mjs',
  ])
})

test('a root config file runs turbo, since every workspace builds on it', () => {
  assert.ok(names(['package.json']).some((name) => name.startsWith('typecheck')))
  assert.ok(names(['turbo.json']).some((name) => name.startsWith('typecheck')))
})

test('a shared file that belongs to no workspace runs turbo on every workspace, not filtered', () => {
  for (const file of ['e2e/support/acceptance-support.ts', 'tsconfig.base.json', 'biome.json']) {
    const turbo = preCommitSteps([file]).find((step) => step.name.startsWith('typecheck'))
    assert.ok(turbo, file)
    assert.ok(!turbo.args.includes('--filter=[HEAD]'), file)
  }
})

test('a deleted code file is not passed to depcruise, which cannot open it', () => {
  const steps = preCommitSteps(['packages/ui/src/old.ts', 'packages/ui/src/new.ts'], {
    exists: (file) => file !== 'packages/ui/src/old.ts',
  })
  assert.deepEqual(steps.find((step) => step.name === 'architecture rules').args, [
    'exec',
    'depcruise',
    'packages/ui/src/new.ts',
  ])
  const onlyDeleted = preCommitSteps(['packages/ui/src/old.ts'], { exists: () => false })
  assert.ok(!onlyDeleted.some((step) => step.name === 'architecture rules'))
})

test('with a copy of the staged files turbo uses the folder cache and biome checks the staged paths', () => {
  const copy = { cacheDir: '/folder/.turbo/cache' }
  const steps = preCommitSteps(['packages/ui/src/button.tsx', 'packages/ui/src/old.ts'], {
    exists: (file) => file !== 'packages/ui/src/old.ts',
    copy,
  })
  const turbo = steps.find((step) => step.name.startsWith('typecheck'))
  assert.ok(turbo.args.includes('--filter=[HEAD]'))
  assert.ok(turbo.args.includes('--cache-dir=/folder/.turbo/cache'))
  const biome = steps.find((step) => step.name === 'biome')
  assert.ok(!biome.args.includes('--staged'))
  assert.equal(biome.args.at(-1), 'packages/ui/src/button.tsx')
  const deletions = preCommitSteps(['packages/ui/src/old.ts'], { exists: () => false, copy })
  assert.ok(!deletions.some((step) => step.name === 'biome'))
})

test('a commit in one workspace runs only the tests its staged files reach, after typecheck and lint', () => {
  const steps = preCommitSteps(
    ['modules/_core/src/app/web/companies/structure/structure.page.tsx'],
    {
      exists: () => true,
    },
  )
  const checks = steps.find((step) => step.name === 'typecheck, lint of the touched workspaces')
  assert.deepEqual(checks.args.slice(3, 5), ['typecheck', 'lint'])
  assert.ok(checks.args.includes('--filter=[HEAD]'))
  const tests = steps.find((step) => step.name === 'tests related to the staged files')
  assert.deepEqual(tests.args.slice(3), [
    'test',
    '--filter=[HEAD]',
    '--',
    '--changed',
    '--passWithNoTests',
  ])
})

// Test files far from any staged one, as many as asked.
const far = (count) =>
  Array.from({ length: count }, (_, i) => `modules/_core/src/app/web/far/far-${i}.test.tsx`)
const testSteps = (files, reached) =>
  preCommitSteps(files, { exists: () => true, reached }).filter((step) =>
    step.name.startsWith('tests '),
  )

test('a commit that reaches as many tests as the limit runs them all and says nothing', () => {
  const files = ['modules/_core/src/domain/companies/errors.ts']
  const reached = far(MAX_RELATED_TESTS)
  assert.deepEqual(testSteps(files, reached), testSteps(files, []))
  assert.equal(limitLine(files, reached), undefined)
})

test('a commit that reaches more tests than the limit runs only the ones beside its files, not those of their subfolders, and says it', () => {
  const files = [
    'modules/_core/src/domain/companies/errors.ts',
    'modules/_core/src/domain/companies/roles/roles.test.ts',
    'packages/protocol/src/errors.ts',
  ]
  const reached = [
    ...far(MAX_RELATED_TESTS),
    'modules/_core/src/domain/companies/errors.test.ts',
    'modules/_core/src/domain/companies/roles/roles.test.ts',
    'modules/_core/src/domain/companies/units/units.test.ts',
    'modules/_core/src/domain/errors.test.ts',
    'packages/protocol/src/errors.test.ts',
  ]
  const [step, ...others] = testSteps(files, reached)
  assert.equal(others.length, 0)
  assert.equal(step.name, 'tests beside the staged files')
  assert.deepEqual(step.args.slice(3), [
    'test',
    '--filter=[HEAD]',
    '--',
    '--changed',
    '--passWithNoTests',
    'src/domain/companies/errors.test.ts',
    'src/domain/companies/roles/roles.test.ts',
    'src/errors.test.ts',
  ])
  assert.equal(
    limitLine(files, reached),
    'The staged files reach 45 test files, over 40: running the 3 beside them; the rest run in `pnpm work pr`.',
  )
})

test('over the limit with no test beside its files, a commit runs no test, says it, and keeps the other steps', () => {
  const files = ['modules/_core/src/domain/companies/errors.ts']
  const reached = far(MAX_RELATED_TESTS + 1)
  assert.deepEqual(testSteps(files, reached), [])
  assert.match(limitLine(files, reached), /running the 0 beside them/)
  const all = names(files, { exists: () => true })
  assert.deepEqual(
    names(files, { exists: () => true, reached }),
    all.filter((name) => name !== 'tests related to the staged files'),
  )
})

test('tests beside the staged files too long for one Windows command line run in several steps', () => {
  const reached = Array.from(
    { length: 100 },
    (_, i) => `packages/ui/src/${String(i).padStart(90, 'a')}.test.ts`,
  )
  const filters = testSteps(['packages/ui/src/button.ts'], reached).map((step) =>
    step.args.slice(step.args.indexOf('--passWithNoTests') + 1),
  )
  assert.equal(filters.length, 2)
  assert.ok(filters.every((paths) => paths.join(' ').length <= MAX_PATHS_LENGTH))
  assert.deepEqual(
    filters.flat(),
    reached.map((path) => path.replace('packages/ui/', '')),
  )
})

test('a shared test file (setup, Vitest config, _shared/testing, CSS) runs the whole suite of its workspace', () => {
  for (const file of [
    'packages/ui/src/styles/tokens.css',
    'modules/_core/vitest.config.ts',
    'apps/web/vite.config.ts',
    'packages/ui/test/setup.ts',
    'apps/api/test/setup.ts',
    'modules/_core/src/app/web/_shared/testing/_shared/render-app.tsx',
  ]) {
    const steps = preCommitSteps([file], { exists: () => true })
    const turbo = steps.find((step) => step.name.startsWith('typecheck'))
    assert.equal(turbo.name, 'typecheck, lint, tests of the touched workspaces', file)
    assert.ok(!turbo.args.includes('--changed'), file)
    assert.ok(!steps.some((step) => step.name === 'tests related to the staged files'), file)
  }
})

test('a staged migration runs db:backward-compat last, a commit without one does not', () => {
  const migration = 'packages/db/migrations/global.d1/0042-units.sql'
  assert.deepEqual(preCommitSteps([migration], { exists: () => true }).at(-1), {
    name: 'backward compatibility',
    command: 'node',
    args: ['scripts/db/backward-compat/backward-compat.mjs', migration],
  })
  // In the copy of the staged files HEAD is detached: the branch goes along, for the ADR-0033 exception.
  const copy = { cacheDir: '.turbo/cache', branch: 'feature/618-x' }
  assert.deepEqual(preCommitSteps([migration], { exists: () => true, copy }).at(-1).args, [
    'scripts/db/backward-compat/backward-compat.mjs',
    '--branch',
    'feature/618-x',
    migration,
  ])
  // A deleted migration is no new one.
  assert.ok(!names([migration], { exists: () => false }).includes('backward compatibility'))
  assert.ok(!names(['packages/db/seed/global/0001-access.sql']).includes('backward compatibility'))
})

test('staged paths too long for a Windows command line are not passed: depcruise, and biome in the copy, read the whole repo', () => {
  // 100 characters with the space after it: the last one has none.
  const path = (i) => `packages/ui/src/${String(i).padStart(80, 'a')}.ts`
  const argsOf = (files, name) =>
    preCommitSteps(files, { exists: () => true, copy: { cacheDir: '.turbo/cache' } }).find(
      (step) => step.name === name,
    ).args
  const fits = Array.from({ length: MAX_PATHS_LENGTH / 100 }, (_, i) => path(i))
  const tooLong = [...fits, path(fits.length)]

  assert.deepEqual(argsOf(fits, 'architecture rules').slice(2), fits)
  assert.deepEqual(argsOf(fits, 'biome').slice(-fits.length), fits)
  assert.deepEqual(argsOf(tooLong, 'architecture rules').slice(2), ['apps', 'packages', 'modules'])
  const biome = argsOf(tooLong, 'biome')
  assert.equal(biome.at(-1), '.')
  assert.ok(!biome.some((arg) => arg.startsWith('packages/')))
})
