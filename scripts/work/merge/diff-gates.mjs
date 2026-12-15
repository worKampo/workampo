// `pnpm work merge`: the gates of the diff, as the lines of what is missing (empty when it passes).
import { matchesGlob } from 'node:path/posix'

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
  'biome.json',
  'biome.jsonc',
  '.dependency-cruiser*',
  'knip.*',
  'lefthook.yml',
  '.gitleaks.toml',
  '.jscpd.json',
  'commitlint.config.mjs',
  '**/tsconfig*.json',
  '**/vitest.config.*',
  '**/playwright.config.*',
]

export const ownGateFiles = (files) =>
  files.filter((file) => OWN_GATES.some((glob) => matchesGlob(file, glob)))

// Level 1 critical paths (a comment-only change does not count) and merge's own gates.
export function diffGate({ files, level1 }) {
  const own = ownGateFiles(files)
  return [
    ...(level1.length
      ? [`The diff touches level 1 critical paths; lo fusiona la persona: ${level1.join(', ')}`]
      : []),
    ...(own.length
      ? [`The diff touches merge's own gates; lo fusiona la persona: ${own.join(', ')}`]
      : []),
  ]
}
