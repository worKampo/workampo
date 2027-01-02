// The checks of a PR in parts, one machine each. The workflows only call it, so how many parts there
// are changes here:
//   pnpm check:part plan check|e2e     the parts this PR needs, as JSON for the workflow's matrix
//   pnpm check:part run <suite> [2/5]  one part; among all, the tests of `pnpm check:ci` and `pnpm e2e`
// Whether all of them were green: parts.verdict.mjs.
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { main } from '../../db/_shared/d1.mjs'
import { branchMigrations, run } from '../../db/backward-compat/backward-compat.mjs'

const CACHE = '--cache-dir=.turbo/cache'
const CORE = '@workampo/core'
// The web's suite and the API's run against the API Worker, which serves the web's build; the backoffice's,
// against its own Worker.
const playwright =
  (app, built = '@workampo/api^...') =>
  (shard) => [
    ['exec', 'turbo', 'run', 'build', `--filter=${built}`],
    ['--filter', app, 'exec', 'playwright', 'test', ...shard],
  ]

/** `machines`: how many parts. `task`: only when turbo says the PR affects it. `commands`: for pnpm. */
export const SUITES = {
  check: {
    // Everything of `pnpm check:ci` that has no suite of its own.
    rest: {
      machines: 1,
      commands: () => [
        ['exec', 'turbo', 'run', 'typecheck', 'lint', '--affected', CACHE],
        ['exec', 'turbo', 'run', 'test', '--affected', `--filter=!${CORE}`, CACHE],
        ['check:static'],
      ],
    },
    core: {
      machines: 3,
      task: `${CORE}#test`,
      commands: (shard) => [
        ['exec', 'turbo', 'run', 'test', `--filter=${CORE}`, CACHE, '--', ...shard],
      ],
    },
    migrations: {
      machines: 1,
      isNeeded: (migrations) => migrations().length > 0,
      commands: () => [['db:backward-compat']],
    },
  },
  e2e: {
    web: { machines: 5, task: '@workampo/web#e2e', commands: playwright('@workampo/web') },
    api: { machines: 2, task: '@workampo/api#e2e', commands: playwright('@workampo/api') },
    bo: {
      machines: 1,
      task: '@workampo/bo#e2e',
      commands: playwright('@workampo/bo', '@workampo/bo'),
    },
  },
}

// Packages without the script show up in the dry run with the command <NONEXISTENT>.
function affectedTasks(task) {
  const args = ['exec', 'turbo', 'run', task, '--affected', '--dry=json']
  return JSON.parse(run('pnpm', args, { maxBuffer: 2 ** 28 }))
    .tasks.filter(({ command }) => command !== '<NONEXISTENT>')
    .map(({ taskId }) => taskId)
}

const partsOf = (suite, machines) =>
  machines === 1
    ? [{ id: suite, suite, shard: '' }]
    : Array.from({ length: machines }, (_, i) => ({
        id: `${suite}-${i + 1}-of-${machines}`,
        suite,
        shard: `${i + 1}/${machines}`,
      }))

/** [{ id, suite, shard }]: `id` names the machine, its cache and its report. */
export function planParts(check, { affected = affectedTasks, migrations = branchMigrations } = {}) {
  if (!Object.hasOwn(SUITES, check)) throw new Error(`Unknown check "${check}": check or e2e.`)
  const tasks = affected(check === 'e2e' ? 'e2e' : 'test')
  return Object.entries(SUITES[check])
    .filter(([, { task }]) => !task || tasks.includes(task))
    .filter(([, { isNeeded }]) => !isNeeded || isNeeded(migrations))
    .flatMap(([suite, { machines }]) => partsOf(suite, machines))
}

/** The pnpm commands of one part. */
export function commandsOf(suite, shard = '') {
  const suites = { ...SUITES.check, ...SUITES.e2e }
  if (!Object.hasOwn(suites, suite)) throw new Error(`Unknown suite "${suite}".`)
  const { machines, commands } = suites[suite]
  const [, part, all] = /^([1-9]\d*)\/([1-9]\d*)$/.exec(shard) ?? []
  // A part never passes for the whole suite, nor the other way round.
  const isRight = machines === 1 ? !shard : Number(part) <= Number(all)
  if (!isRight)
    throw new Error(`"${suite}" ${machines === 1 ? 'has no parts' : 'needs its part, as in 1/2'}.`)
  return commands(shard ? [`--shard=${shard}`] : [])
}

const COMMANDS = {
  plan(check) {
    const line = `parts=${JSON.stringify(planParts(check))}`
    console.log(line)
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`)
  },
  run(suite, shard) {
    for (const args of commandsOf(suite, shard)) run('pnpm', args, { stdio: 'inherit' })
  },
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(() => {
    const [name, ...args] = process.argv.slice(2)
    if (!Object.hasOwn(COMMANDS, name ?? ''))
      throw new Error('Use: pnpm check:part plan <check> | run <suite> [n/m]')
    COMMANDS[name](...args)
  })
