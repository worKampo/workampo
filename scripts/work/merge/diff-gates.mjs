// `pnpm work merge`: the gates of the diff, as the lines of what is missing (empty when it passes).
import { matchesPath } from '../../lib/critical-paths.mjs'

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
  'project.yaml',
  '.coderabbit.yaml',
  '**/turbo.json',
  '**/biome.json',
  '**/biome.jsonc',
  // Biome reads the ignore file.
  '**/.gitignore',
  '.gitattributes',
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

// Level 1 critical paths (a comment-only change does not count), merge's own gates and the paths
// of the diff that differ only by case from another path (`collisions`, as `caseCollisions` gives).
export function diffGate({ files, level1, collisions = [] }) {
  const own = ownGateFiles(files)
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
