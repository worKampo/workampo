import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tryRun } from '../github-cli/github-cli.mjs'

// Returns what is wrong, each with the command that fixes it; empty when the identity is right.
export function checkIdentity(config, io) {
  const { commitEmail, repository } = config.github
  const problems = []
  const email = tryRun(io, { command: 'git', args: ['config', 'user.email'] })?.trim() ?? ''
  if (email !== commitEmail)
    problems.push(
      `git user.email is ${email ? `"${email}"` : 'not set'}, not the project's noreply. Fix: git config user.email "${commitEmail}" (docs/process/bootstrap.md)`,
    )
  // Only an installation token can list the installation's repositories.
  const repos = io.env.GH_TOKEN
    ? tryRun(io, {
        command: 'gh',
        args: ['api', '/installation/repositories', '--jq', '[.repositories[].full_name]'],
      })
    : null
  if (!repos || !JSON.parse(repos).includes(repository))
    problems.push(
      `GH_TOKEN is not a token of the agents' App for ${repository}. Fix: GH_TOKEN=$(node scripts/github/app-token.mjs)`,
    )
  return problems
}

export function boardFix(env = {}) {
  if (env.BOARD_TOKEN)
    return 'the board App needs the organization permission Projects: Read and write'
  if (env.GITHUB_ACTIONS) return 'the job has no BOARD_TOKEN from the board App (ADR-0069)'
  return "the agents' App needs the organization permission Projects: Read and write"
}

const APP_TOKEN_SCRIPT = join(
  fileURLToPath(new URL('../../../', import.meta.url)),
  'scripts/github/app-token.mjs',
)

// pnpm work acts only as the agents' App (ADR-0093): no fallback to the person's SSH key or gh login.
export function ensureAppToken(io) {
  if (io.env.GH_TOKEN) return
  let token = ''
  let cause = 'app-token.mjs printed nothing'
  try {
    token = io.run('node', [APP_TOKEN_SCRIPT]).trim()
  } catch (error) {
    cause = error.message
  }
  if (!token)
    throw new Error(`pnpm work acts as the agents' App and could not get its token: ${cause}`)
  io.env.GH_TOKEN = token
}

export function assertIdentity(config, io) {
  const problems = checkIdentity(config, io)
  if (problems.length)
    throw new Error(`Refusing to act under this identity:\n- ${problems.join('\n- ')}`)
}
