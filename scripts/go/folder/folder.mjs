// The ticket folder: one branch at a time, and nothing of the person's is ever thrown away.
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { stopAgentServer } from '../../dev/dev.mjs'
import { appToken } from '../../github/client.mjs'
import { cleanEnv } from '../agent/agent.mjs'
import { OWN_FILES } from '../go.place.mjs'
import { createPush } from '../push/push.mjs'
import { repoErrors } from '../rules/rules.check.mjs'
import { committedSteps } from '../steps/steps.mjs'
import { isNetwork } from '../ticket/ticket.errors.mjs'

// Outside .work: what the browser tests leave, and the data and the log of the agent's server.
const TEMPORARY = [
  ...['api', 'web', 'bo'].flatMap((app) => [
    `apps/${app}/playwright-report`,
    `apps/${app}/test-results`,
  ]),
  ...['apps/api/.wrangler/agent', '.wrangler/agent-server.log'],
]
// Any other data left there since the ticket began is a copy of its own.
const DATA = 'apps/api/.wrangler'
const KEPT_DATA = ['dev', 'e2e', 'e2e-web', 'e2e-bo', 'vitest', 'tmp']
const namesIn = (folder) => (existsSync(folder) ? readdirSync(folder) : [])

const authEnv = () => ({
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
  GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${appToken()}`).toString('base64')}`,
})

const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
/** What talks to GitHub is tried again when the network fails for a moment, unless `isOnce`. */
function overNetwork(action, { isOnce } = {}) {
  for (let attempt = 1; ; attempt++)
    try {
      return action()
    } catch (error) {
      if (isOnce || attempt === 5 || !isNetwork(error)) throw error
      wait(30_000)
    }
}

const gitIn = (cwd) => {
  const run = (args, env) =>
    execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      // In English whatever the computer speaks: its errors are read.
      env: { ...process.env, LC_ALL: 'C', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  const attempt = (args) => {
    try {
      return run(args)
    } catch {
      return null
    }
  }
  return { run, attempt }
}

// Changes without a commit wait here, never lost, until their branch is back.
const asideOf = (branch) => `pnpm go: ${branch}`

const pnpmInstall = (cwd) =>
  execFileSync('pnpm install --frozen-lockfile --prefer-offline', {
    // Not on our console, where it would break the line that is redrawn.
    ...{ cwd, shell: true, env: cleanEnv(process.env), stdio: 'pipe' },
  })

export const slug = (title) =>
  title
    .normalize('NFD')
    .replace(/[^\w\s-]/g, '')
    .toLowerCase()
    .trim()
    .split(/[\s_-]+/)
    .slice(0, 5)
    .join('-')

function erase(path) {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 5 })
  } catch (error) {
    // Still open in some program: the next `pnpm go` deletes it, and the ticket is done all the same.
    console.log(`No he podido borrar ${path}: ${error.code}`)
  }
}

export function ticketFolder({ dir, main, url, install = pnpmInstall, auth = authEnv }) {
  const { run, attempt } = gitIn(dir)
  const work = join(dir, '.work')
  const repo = new URL(url).pathname.slice(1).replace(/\.git$/, '')
  const remote = (args, how) => overNetwork(() => run(args, auth()), how)
  const fetch = (branch, how) =>
    remote(['fetch', url, `+refs/heads/${branch}:refs/remotes/origin/${branch}`], how)
  const { push, catchUp } = createPush({ dir, url, run, attempt, remote, fetch })

  return {
    dir,
    /** Every commit is the project's, never of the computer's own user. */
    checkAuthor(email) {
      for (const who of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT'])
        if (!attempt(['var', who])?.includes(`<${email}>`))
          throw new Error(`En ${dir}, el usuario de Git no es el del proyecto. No empiezo nada.`)
    },
    head: () => run(['rev-parse', 'HEAD']),
    isClean: () => run(['status', '--porcelain']) === '',
    ahead: () => Number(run(['rev-list', '--count', 'origin/master..HEAD'])),
    /** The short name of a commit of the branch, or undefined when it is not one of its own. */
    ownCommit: (sha) =>
      run(['rev-list', 'origin/master..HEAD'])
        .split('\n')
        .find((own) => own.startsWith(sha.toLowerCase()))
        ?.slice(0, 8),
    push,
    /** The steps its commits say, also before the folder is on the branch; null without a branch. */
    committedSteps: (branch) =>
      committedSteps({ dir, ref: `refs/heads/${branch}` }) ??
      committedSteps({ dir, ref: `refs/remotes/origin/${branch}` }),
    /** Puts the folder on the branch, with GitHub's commits and the changes a cut left in it. */
    checkout(branch, number) {
      fetch('master')
      const isRemote = remote(['ls-remote', url, `refs/heads/${branch}`]) !== ''
      if (isRemote) fetch(branch)
      const current = run(['branch', '--show-current'])
      if (current !== branch) {
        attempt(['merge', '--abort'])
        if (run(['status', '--porcelain'])) run(['stash', 'push', '-u', '-m', asideOf(current)])
        const isLocal = attempt(['rev-parse', '--verify', `refs/heads/${branch}`]) !== null
        const from = isRemote ? `origin/${branch}` : 'origin/master'
        run(isLocal ? ['switch', branch] : ['switch', '--no-track', '-c', branch, from])
      }
      if (isRemote) catchUp({ branch, number })
      const aside = run(['stash', 'list', '--format=%gd %gs'])
        .split('\n')
        .find((line) => line.endsWith(asideOf(branch)))
      if (aside) run(['stash', 'pop', aside.split(' ')[0]])
      install(dir)
    },
    commitNothing: () => run(['commit', '--allow-empty', '-m', 'chore: run CI again']),
    /** Brings master in; false when it leaves conflicts for the agent. */
    mergeMaster() {
      fetch('master')
      return attempt(['merge', 'origin/master', '--no-edit']) !== null
    },
    /** The main folder shows what was merged, unless the person is doing something in it. */
    updateMain() {
      fetch('master')
      const { run: inMain, attempt: tryMain } = gitIn(main)
      if (inMain(['branch', '--show-current']) === 'master')
        tryMain(['merge', '--ff-only', 'origin/master'])
    },
    /** The same rules CI's check-pr applies, with their code: what fails, or null. */
    prErrors({ body, branch }) {
      const [BASE_SHA, HEAD_SHA] = ['origin/master', 'HEAD'].map((ref) => run(['rev-parse', ref]))
      const what = { BASE_SHA, HEAD_SHA, HEAD_REF: branch, PR_BODY: body, GH_REPO: repo }
      const env = { ...process.env, ...what, GH_TOKEN: appToken() }
      const options = { cwd: dir, env, encoding: 'utf8' }
      const { status, stdout, stderr } = spawnSync('node', ['scripts/checks/pr/pr.mjs'], options)
      return status === 0 ? null : `${stdout}${stderr}` || 'check-pr did not run.'
    },
    repoErrors: () => repoErrors(dir),
    leftovers: () => namesIn(work).filter((name) => !OWN_FILES.includes(name)),
    /** Nothing temporary of a closed ticket stays. What is loose in .work may be the person's. */
    clean(number, since = Number.POSITIVE_INFINITY) {
      stopAgentServer(dir)
      for (const path of [`.work/${number}`, ...TEMPORARY]) erase(join(dir, path))
      for (const name of namesIn(join(dir, DATA))) {
        const path = join(dir, DATA, name)
        if (!KEPT_DATA.includes(name) && statSync(path).birthtimeMs >= since) erase(path)
      }
    },
    files(number) {
      const folder = join(work, String(number))
      mkdirSync(folder, { recursive: true })
      const path = (name) => join(folder, name)
      return {
        read: (name) => (existsSync(path(name)) ? readFileSync(path(name), 'utf8') : ''),
        write: (name, text) => writeFileSync(path(name), text),
        remove: (name) => rmSync(path(name), { force: true }),
      }
    },
  }
}
