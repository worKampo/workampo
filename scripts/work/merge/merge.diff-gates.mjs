// `pnpm work merge`: the gates of the diff, as the lines of what is missing (empty when it passes).
import { matchesPath } from '../../lib/critical-paths/critical-paths.mjs'

// What CI and merge run, and the config they read: a PR that changes them would judge itself, so
// the person merges it.
export const OWN_GATES = [
  'scripts/**',
  '.github/**',
  '.claude/**',
  '**/package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.npmrc',
  // pnpm install loads it, in CI too.
  '**/.pnpmfile.cjs',
  '**/.pnpmfile.mjs',
  'project.yaml',
  '.coderabbit.yaml',
  '**/turbo.json',
  '**/biome.json',
  '**/biome.jsonc',
  // Biome reads the ignore file.
  '**/.gitignore',
  // Git applies it, nested ones too, to the bytes of the checkout that wrangler reads.
  '**/.gitattributes',
  '.nvmrc',
  '.dependency-cruiser*',
  'knip.*',
  'lefthook.yml',
  '.gitleaks.toml',
  '.jscpd.json',
  'commitlint.config.mjs',
  '**/tsconfig*.json',
  '**/vitest.config.*',
  // The web's vitest config lives there.
  '**/vite.config.*',
  '**/playwright.config.*',
  // Merge and the Size check read the critical paths: moving a glob of level 1 is the person's.
  'docs/procedures/critical-paths.md',
  // The reviewer pass's brief, and the agents' instructions.
  'docs/agents/reviewer.md',
  'docs/process/review.md',
  'AGENTS.md',
  'CLAUDE.md',
  // What the deploy runs and migrates.
  '**/wrangler.json',
  '**/wrangler.jsonc',
  '**/wrangler.toml',
]

// Case does not matter, as on a Windows checkout.
export const ownGateFiles = (files) =>
  files.filter((file) => OWN_GATES.some((glob) => matchesPath(file, glob)))

// A segment a Windows checkout reads as another file or cannot write: a short name (`~1`), one
// ending in a dot or a space, a reserved or control character, or a device name with or without
// an extension.
const SHORT_NAME = /~\d/
const RESERVED_CHAR = /[:\\<>"|?*]/
const DEVICE =
  /^(?:con|prn|aux|nul|com[1-9\u00b9\u00b2\u00b3]|lpt[1-9\u00b9\u00b2\u00b3]) *(?:\.|$)/i
const isControl = (char) => char.charCodeAt(0) < 32 || char === '\u007f'
const isUnsafe = (segment) =>
  SHORT_NAME.test(segment) ||
  /[. ]$/.test(segment) ||
  RESERVED_CHAR.test(segment) ||
  [...segment].some(isControl) ||
  DEVICE.test(segment)

export const windowsUnsafeFiles = (files) => files.filter((file) => file.split('/').some(isUnsafe))

// Level 1 critical paths (a comment-only change does not count), merge's own gates, the paths of
// the diff that differ only by case from another path (`collisions`, as `caseCollisions` gives)
// and those a Windows checkout reads as another file.
export function diffGate({ files, level1, collisions = [] }) {
  const own = ownGateFiles(files)
  const unsafe = windowsUnsafeFiles(files)
  return [
    ...(level1.length
      ? [`The diff touches level 1 critical paths; lo fusiona la persona: ${level1.join(', ')}`]
      : []),
    ...(own.length
      ? [`The diff touches merge's own gates; lo fusiona la persona: ${own.join(', ')}`]
      : []),
    ...(collisions.length
      ? [
          `Paths of the diff differ only by case from another path at the head or on master, the same file on a Windows checkout; lo fusiona la persona: ${collisions.map(({ file, others }) => `${file} (${others.join(', ')})`).join(', ')}`,
        ]
      : []),
    ...(unsafe.length
      ? [
          `Paths of the diff have a Windows short name, a reserved name or character, or end in a dot or a space; lo fusiona la persona: ${unsafe.map((file) => JSON.stringify(file).slice(1, -1)).join(', ')}`,
        ]
      : []),
  ]
}

// The paths of the diff, or a folder of them, spelt with another case at the head or on master
// (`paths`, the trees' paths): each with the other spellings.
export function caseCollisions({ files, paths }) {
  const spellings = new Map()
  const add = (name) => {
    const key = name.toLowerCase()
    spellings.set(key, (spellings.get(key) ?? new Set()).add(name))
  }
  const prefixes = (path) => {
    const parts = path.split('/')
    return parts.map((_, i) => parts.slice(0, i + 1).join('/'))
  }
  for (const path of [...paths, ...files]) prefixes(path).forEach(add)
  return files.flatMap((file) => {
    const others = prefixes(file).flatMap((name) =>
      [...spellings.get(name.toLowerCase())].filter((other) => other !== name),
    )
    return others.length ? [{ file, others: [...new Set(others)] }] : []
  })
}
