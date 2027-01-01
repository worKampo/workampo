// Runs the binaries deploy needs (git, turbo, sentry-cli, wrangler), passing tokens only through the
// environment. What talks to Cloudflare or Sentry is repeated when the network fails.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sleepSync, withRetries } from './retry/retry.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const TEE = fileURLToPath(new URL('./retry/retry.tee.mjs', import.meta.url))
const STATUS = new URL('./retry/retry.wrangler-status.mjs', import.meta.url).href
const MAX_OUTPUT = 64 * 1024 * 1024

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

const REAL = { log: console.log, sleep: sleepSync }

// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
export function run(command, args, { cwd = ROOT, env = process.env, io = REAL } = {}) {
  const [file, ...prefix] = BINARIES[command](cwd)
  const call = { file, args: [...prefix, ...args], cwd, env }
  // Only output we parse is captured; a build shows its log in CI.
  const isCaptured =
    command === 'git' ||
    (command === 'turbo' && args[0] === 'ls') ||
    (command === 'wrangler' && args.includes('--json'))
  const isRemote =
    (command === 'wrangler' && !args.includes('--dry-run')) ||
    (command === 'sentry-cli' && args[1] === 'upload')
  if (!isRemote) return exec({ ...call, output: isCaptured ? 'pipe' : 'inherit' })

  if (command === 'wrangler')
    call.env = { ...env, NODE_OPTIONS: `${env.NODE_OPTIONS ?? ''} --import=${STATUS}`.trim() }
  const attempt = () => (isCaptured ? execCaptured(call) : execTee(call))
  return withRetries({ what: nameOf(command, args), attempt }, io)
}

// The command and its target: what follows can be a whole SQL text.
function nameOf(command, args) {
  const firstFlag = args.findIndex((arg) => arg.startsWith('-'))
  return [command, ...args.slice(0, firstFlag < 0 ? undefined : firstFlag)].join(' ')
}

const exec = ({ file, args, cwd, env, output }) =>
  execFileSync(file, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', output, output] })

function execCaptured(call) {
  try {
    return exec({ ...call, output: 'pipe' })
  } catch (error) {
    throw withWritten(error, `${error.stdout}\n${error.stderr}`)
  }
}

// Its output is shown while it runs; the copy is only to know why it failed.
function execTee({ file, args, cwd, env }) {
  try {
    execFileSync(process.execPath, [TEE, file, ...args], {
      cwd,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'inherit', 'inherit', 'pipe'],
      maxBuffer: MAX_OUTPUT,
    })
    return ''
  } catch (error) {
    const written = error.output?.[3] ?? ''
    // Already on screen: without this, Node would print it again with the error.
    error.output = null
    throw withWritten(error, written)
  }
}

// Not enumerable, so an error that ends the deploy does not print it twice.
const withWritten = (error, written) => Object.defineProperty(error, 'written', { value: written })
