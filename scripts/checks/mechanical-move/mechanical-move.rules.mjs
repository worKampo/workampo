// What a rename may not do even with its text unchanged (ADR-0106 §5): switch a check or a workflow on
// or off, turn a test into a module or take it out of its runner's reach, leave its workspace or its
// critical path, take another file's place, or change a file's mode.
import { posix } from 'node:path'

const CRITICAL_PATHS = 'docs/procedures/critical-paths.md'
// Folders whose place is what makes them work: workflows, agent settings, hooks, migrations.
const PROTECTED = /^(?:\.github|\.claude|\.husky|\.vscode|packages\/db\/migrations)\//
// Files a tool finds by their name: configurations and dotfiles.
const CONFIG =
  /(?:^|\/)(?:package\.json|tsconfig[^/]*\.json|[^/]*\.config\.[^/]+|biome\.jsonc?|wrangler\.[^/]+|turbo\.json|knip\.[^/]+|pnpm-[^/]+\.yaml|\.[^/]+)$/

// The kind a name ends in: `.test.ts`, `.int.test.ts`, `.e2e.ts`, `.test-support.ts`, `.d.ts`, `.tsx`.
const kindOf = (path) =>
  /(?:\.int)?(?:\.test|\.e2e|\.spec|\.test-support|\.d)?\.[^./]+$/.exec(
    posix.basename(path),
  )?.[0] ?? ''
// The workspace a file belongs to: apps/web, packages/ui, modules/_core, or the first folder.
const areaOf = (path) =>
  /^(?:apps|packages|modules)\//.test(path)
    ? path.split('/').slice(0, 2).join('/')
    : path.split('/')[0]

// Where a test runner looks for a test: a layer of a module, an e2e suite, a package's or app's
// folder, scripts/. A test that leaves its zone may leave every runner's globs.
const TEST_ZONE =
  /^(?:modules\/[^/]+\/src\/(?:server\/use-cases|server\/db|app\/use-cases|app\/web|domain|i18n)|modules\/[^/]+\/e2e\/(?:acceptance\/)?(?:api|web)|(?:apps|packages)\/[^/]+\/(?:src|e2e|test)|scripts)\//
const IS_TEST = /\.(?:test|e2e|spec)\.[^./]+$/
const zoneOf = (path) => TEST_ZONE.exec(path)?.[0] ?? posix.dirname(path)

const globsOf = (text) => [...(text ?? '').matchAll(/^- `([^`]+)`/gm)].map(([, glob]) => glob)

function renameErrors({ from, to }, { oldGlobs, newGlobs }) {
  const errors = []
  if (PROTECTED.test(from) || PROTECTED.test(to)) errors.push('a protected folder')
  if (!from.includes('/') || !to.includes('/')) errors.push('a file at the repo root')
  if (CONFIG.test(from) || CONFIG.test(to)) errors.push('a configuration file')
  if (kindOf(from) !== kindOf(to))
    errors.push(`its kind changes (${kindOf(from)} -> ${kindOf(to)})`)
  if (areaOf(from) !== areaOf(to)) errors.push(`it leaves ${areaOf(from)}`)
  else if (IS_TEST.test(from) && zoneOf(from) !== zoneOf(to))
    errors.push(`a test leaves ${zoneOf(from)}, where its runner looks`)
  const left = oldGlobs.filter(
    (glob, at) => posix.matchesGlob(from, glob) !== posix.matchesGlob(to, newGlobs[at] ?? glob),
  )
  if (left.length) errors.push(`its critical path changes (${left.join(', ')})`)

  return errors.map((why) => `${from} -> ${to}: may not be renamed: ${why}`)
}

// A file that lands where another one was (or beside it under another suffix) would take the place of
// that one for every file that names it and is not in the diff.
const placeKey = (path) => path.replace(/(?:\/index)?\.[^/.]+$/, '')

export function moveRuleErrors({ changes, renames, oldFiles, readOld, readNew }) {
  const oldGlobs = globsOf(readOld(CRITICAL_PATHS))
  const newGlobs = globsOf(readNew(CRITICAL_PATHS))
  const errors =
    oldGlobs.length === newGlobs.length ? [] : [`${CRITICAL_PATHS}: the list of globs changes`]
  const before = new Map(oldFiles.map((path) => [placeKey(path), path]))
  for (const [from, to] of renames) {
    errors.push(...renameErrors({ from, to }, { oldGlobs, newGlobs }))
    const was = before.get(placeKey(to))
    if (was && was !== from) errors.push(`${to}: takes the place of ${was}`)
  }
  for (const { from, to, modes } of changes) {
    if ([from, to].some((path) => path.includes('\n')))
      errors.push(`${JSON.stringify(to)}: a path with a line break`)
    if (modes && modes[0] !== modes[1] && !modes.includes('000000'))
      errors.push(`${to}: its mode changes (${modes[0]} -> ${modes[1]})`)
  }

  return errors
}
