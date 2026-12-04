import { homedir } from 'node:os'
import { join } from 'node:path'

const BRANCH_TICKET = /^(?:feature|bugfix|hotfix)\/(\d+)-/

export const PROGRESS_FILE = '.work/PROGRESS.md'

export function ticketFromBranch(branch) {
  const match = branch?.match(BRANCH_TICKET)
  return match ? Number(match[1]) : null
}

export function commentAuthor(comment) {
  return comment.user?.login ?? null
}

// Anyone can comment on the public repo: only comments by the App or the project account are read,
// so a stranger's comment cannot feed instructions to an agent. The type is checked because
// anyone can register the App's bare name as a user; only the REST API tells users from bots.
export function trustedAuthors(config) {
  return [
    { login: config.github.account, type: 'User' },
    { login: `${config.github.agentsApp.name}[bot]`, type: 'Bot' },
  ]
}

// REST serves the comments of issues and PRs alike; `gh ... --json comments` hides the author type.
export function readComments(io, { repository, number }) {
  const lines = io.run('gh', [
    'api',
    `repos/${repository}/issues/${number}/comments`,
    '--paginate',
    '--jq',
    '.[]',
  ])
  return lines
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

export function isHeadedBy(comment, { heading, authors }) {
  const firstLine = (comment.body ?? '').split('\n')[0]
  const { login, type } = comment.user ?? {}
  return authors.some((a) => a.login === login && a.type === type) && heading.test(firstLine)
}

const PROGRESS_HEADING = /^\s*#{1,6}\s*Progress\s*$/

export function latestProgress(comments, authors) {
  return (
    (comments ?? []).findLast((c) => isHeadedBy(c, { heading: PROGRESS_HEADING, authors })) ?? null
  )
}

export function progressSource(comment, where) {
  return `From the "Progress" comment by ${commentAuthor(comment)} on ${where}`
}

export function tryRun(io, { command, args }) {
  try {
    return io.run(command, args)
  } catch {
    return null
  }
}

// Returns what is wrong, each with the command that fixes it; empty when the identity is right.
export function checkIdentity(config, io) {
  const { commitEmail, account, repository } = config.github
  const problems = []
  const email = tryRun(io, { command: 'git', args: ['config', 'user.email'] })?.trim() ?? ''
  if (email !== commitEmail)
    problems.push(
      `git user.email is ${email ? `"${email}"` : 'not set'}, not the project's noreply. Fix: git config user.email "${commitEmail}" (docs/process/bootstrap.md)`,
    )
  if (io.env.GH_TOKEN) {
    // Only an installation token can list the installation's repositories.
    const repos = tryRun(io, {
      command: 'gh',
      args: ['api', '/installation/repositories', '--jq', '[.repositories[].full_name]'],
    })
    if (!repos || !JSON.parse(repos).includes(repository))
      problems.push(
        `GH_TOKEN is not a token of the agents' App for ${repository}. Fix: GH_TOKEN=$(node scripts/github/app-token.mjs), or unset GH_TOKEN to use the gh login`,
      )
  } else {
    const login = tryRun(io, { command: 'gh', args: ['api', 'user', '--jq', '.login'] })?.trim()
    const dir = personGhConfigDir(io.env, homedir())
    if (login !== account)
      problems.push(
        `gh (config ${dir}) is logged in as ${login || 'nobody'}, not ${account}. Fix: log in as ${account} in that config, without switching the global gh account: ${loginCommand(dir)}`,
      )
  }
  return problems
}

// The same gh command for Git Bash and for PowerShell or cmd, against one config dir. On Windows the variable
// and gh.exe run in one cmd process: a gh shell function in the profile may set and remove GH_CONFIG_DIR itself.
export function ghCommand(dir, args) {
  const bash = `'${dir.replaceAll("'", "'\\''")}'`
  return `GH_CONFIG_DIR=${bash} gh ${args} (PowerShell or cmd: cmd /c "set GH_CONFIG_DIR=${dir}&& gh ${args}") (docs/process/bootstrap.md)`
}

function loginCommand(dir) {
  return ghCommand(dir, 'auth login -h github.com -s project')
}

// Read-only commands skip checkIdentity, so a config without a login surfaces as gh's own error.
export function withLoginHint(message, env) {
  if (env.GH_TOKEN || !message.includes('gh auth login')) return message
  return `${message}\nThe project gh config has no login. Fix: ${loginCommand(personGhConfigDir(env, homedir()))}`
}

export function boardFix(env = {}) {
  if (env.BOARD_TOKEN)
    return 'the board App needs the organization permission Projects: Read and write'
  if (env.GITHUB_ACTIONS) return 'the job has no BOARD_TOKEN from the board App (ADR-0069)'
  return env.GH_TOKEN
    ? "the agents' App needs the organization permission Projects: Read and write"
    : `gh needs the project scope in its config: ${ghCommand(personGhConfigDir(env, homedir()), 'auth refresh -s project')}`
}

// The person's gh keeps its own config, so the machine's global gh account is never used or switched.
// Same folder as the bootstrap's gh shell functions, so both share one login.
export function personGhConfigDir(env, home) {
  if (env.GH_TOKEN) return null
  return env.GH_CONFIG_DIR || join(home, '.config', 'gh-workampo')
}

// gh prefers GITHUB_TOKEN over the stored login, so another account's token would win in the person's path.
export function usePersonGh(env, home) {
  const dir = personGhConfigDir(env, home)
  if (!dir) return
  env.GH_CONFIG_DIR = dir
  delete env.GITHUB_TOKEN
}

export function assertIdentity(config, io) {
  const problems = checkIdentity(config, io)
  if (problems.length)
    throw new Error(`Refusing to act under this identity:\n- ${problems.join('\n- ')}`)
}

export function ghJson(io, args) {
  return JSON.parse(io.run('gh', args))
}

export function readBranches(io) {
  const branches = new Map()
  const refs = io
    .run('git', ['for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/remotes/origin'])
    .split(/\r?\n/)
    .filter(Boolean)
  // Local refs come first, so they win over origin/.
  for (const ref of refs) {
    const branch = ref.replace(/^origin\//, '')
    const number = ticketFromBranch(branch)
    if (!number || branches.has(number)) continue
    branches.set(number, {
      branch,
      progress: tryRun(io, { command: 'git', args: ['show', `${ref}:${PROGRESS_FILE}`] }),
    })
  }
  return branches
}

export function shown(arg) {
  return /[\s"']/.test(arg) ? JSON.stringify(arg) : arg
}

export function actor(args, io) {
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  return (command, commandArgs, options) => {
    if (!args.dryRun) return io.run(command, commandArgs, options)
    io.log(`Would run: ${[command, ...commandArgs].map(shown).join(' ')}`)
    if (options?.input) io.log(options.input)
    return ''
  }
}

export function viewIssue(io, { number, fields, config }) {
  return ghJson(io, [
    'issue',
    'view',
    String(number),
    '--repo',
    config.github.repository,
    '--json',
    fields,
  ])
}

export function parentOf(io, { issue, config }) {
  const fromApi = tryRun(io, {
    command: 'gh',
    args: [
      'api',
      `repos/${config.github.repository}/issues/${issue.number}/parent`,
      '--jq',
      '.number',
    ],
  })?.trim()
  if (fromApi) return Number(fromApi)
  const fromBody = (issue.body ?? '').match(/^PRD #(\d+)/m)
  return fromBody ? Number(fromBody[1]) : null
}

// The App token travels only in the environment of the push (GIT_CONFIG_*), never in argv,
// a remote, a log or an error message: argv is visible to every process on the machine.
export function pushEnv(token) {
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64')
  return {
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
  }
}

// A git call over HTTPS with the App token in its environment; its error never shows the token.
export function gitWithToken(run, { gitArgs, token }) {
  const env = pushEnv(token)
  try {
    return run('git', gitArgs, { env })
  } catch (error) {
    const secrets = [token, env.GIT_CONFIG_VALUE_0.split(' ').at(-1)]
    throw new Error(secrets.reduce((text, s) => text.replaceAll(s, '***'), error.message))
  }
}

// The App works over HTTPS: origin is the person's SSH remote.
export function remoteOf(config, io) {
  return io.env.GH_TOKEN ? `https://github.com/${config.github.repository}.git` : 'origin'
}

// Explicit refspecs: a narrowed remote.origin.fetch would leave origin/* stale.
export function fetchRef({ ref, config, io, act }) {
  const refspec = `${ref}:${ref.replace('refs/heads/', 'refs/remotes/origin/')}`
  const fetchArgs = ['fetch', remoteOf(config, io), refspec]
  const token = io.env.GH_TOKEN
  return token ? gitWithToken(act, { gitArgs: fetchArgs, token }) : act('git', fetchArgs)
}

export function push(io, { branch, args, config }) {
  const token = io.env.GH_TOKEN
  if (!token) return actor(args, io)('git', ['push', '-u', 'origin', branch])
  const url = `https://github.com/${config.github.repository}.git`
  if (args.dryRun)
    return io.log(`Would run: GIT_CONFIG_VALUE_0=<GH_TOKEN header> git push ${url} ${branch}`)
  gitWithToken(io.run, { gitArgs: ['push', url, branch], token })
}
