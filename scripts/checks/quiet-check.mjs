// `pnpm check`: one line per green step, the whole output only of the first failing one.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export function quietCheck(steps, { run, log }) {
  for (const { name, command, args } of steps) {
    const { status, output } = run(command, args)
    if (status !== 0) {
      log(`✗ ${name}\n${output}`)
      return status || 1
    }
    log(`✓ ${name}`)
  }
  return 0
}

const STEPS = [
  {
    name: 'typecheck, lint, tests',
    command: 'pnpm',
    args: ['exec', 'turbo', 'run', 'typecheck', 'lint', 'test'],
  },
  { name: 'biome', command: 'pnpm', args: ['exec', 'biome', 'check', '.'] },
  {
    name: 'architecture rules',
    command: 'pnpm',
    args: ['exec', 'depcruise', 'apps', 'packages', 'modules'],
  },
  { name: 'unused code', command: 'node', args: ['scripts/checks/knip.mjs'] },
  { name: 'repo checks', command: 'pnpm', args: ['check:repo'] },
]

// Started through pnpm, npm_execpath is pnpm's own script: Node cannot spawn pnpm.cmd without a shell.
// `cwd` and `env` default to the process's own.
export const runner =
  ({ cwd, env } = {}) =>
  (command, args) => {
    const [file, fileArgs] =
      command === 'pnpm' && process.env.npm_execpath
        ? [process.execPath, [process.env.npm_execpath, ...args]]
        : [command, args]
    const result = spawnSync(file, fileArgs, {
      cwd,
      env,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      shell: file === 'pnpm' && process.platform === 'win32',
    })
    return {
      status: result.status ?? 1,
      output: `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ?? ''}`,
    }
  }

export const run = runner()

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = quietCheck(STEPS, { run, log: console.log })
