// Runs the binaries deploy needs (git, turbo, sentry-cli, wrangler), passing tokens only through the
// environment.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))

const require = createRequire(import.meta.url)
const BINARIES = {
  git: () => ['git'],
  turbo: () => [process.execPath, require.resolve('turbo/bin/turbo')],
  'sentry-cli': () => [process.execPath, require.resolve('@sentry/cli/bin/sentry-cli')],
  // Wrangler is a dependency of each Worker, not of the root workspace.
  wrangler: (cwd) => [
    process.execPath,
    join(cwd, 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
  ],
}

// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
export function run(command, args, { cwd = ROOT, env = process.env } = {}) {
  const [file, ...prefix] = BINARIES[command](cwd)
  // Only output we parse is captured; a build shows its log in CI.
  const isCaptured =
    command === 'git' ||
    (command === 'turbo' && args[0] === 'ls') ||
    (command === 'wrangler' && args.includes('--json'))
  return execFileSync(file, [...prefix, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    stdio: ['ignore', isCaptured ? 'pipe' : 'inherit', isCaptured ? 'pipe' : 'inherit'],
  })
}
