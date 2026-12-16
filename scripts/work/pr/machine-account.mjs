// The machine account opens the PR in the no-customers mode: CodeRabbit reviews a member's PR,
// not a bot's. Its token stays in this file's functions and travels only in a child's env.
import { homedir } from 'node:os'
import { join } from 'node:path'

const SHOWN_PATH = '~/.workampo/agent-pr-token'
const BOOTSTRAP = 'docs/process/bootstrap.md'
const EXPIRATION = 'github-authentication-token-expiration'
const WARN_WITHIN = 7 * 24 * 60 * 60 * 1000
const STAMP = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*(UTC|GMT|Z|[+-]\d{2}:?\d{2})?$/i

// A usable token gives { login, env, warning? }; otherwise { reason }, the line the person reads.
export function machineAccount(io) {
  const path = join(homedir(), '.workampo', 'agent-pr-token')
  const token = io.exists(path) ? io.readFile(path).trim() : ''
  if (!token)
    return {
      reason: `No machine account token in ${SHOWN_PATH} (set it up with ${BOOTSTRAP}).`,
    }

  const env = { GH_TOKEN: token }
  const answer = checkToken(io, env)
  if (!answer)
    return {
      reason: `GitHub rejected the machine account token (expired or revoked): renew it (${BOOTSTRAP}).`,
    }

  const expiry = answer.expiry
  if (expiry && expiry.at <= io.now().getTime())
    return {
      reason: `The machine account token expired on ${expiry.date}: renew it (${BOOTSTRAP}).`,
    }
  const warning =
    expiry && expiry.at - io.now().getTime() <= WARN_WITHIN
      ? `The machine account token expires on ${expiry.date}: renew it before then (${BOOTSTRAP}).`
      : null

  return { login: answer.login, env, warning }
}

// gh's own error could quote what it was given: only a redacted message leaves this function.
// The account opens the PR and nothing else (ADR-0093): any gh call other than the REST POST that
// creates a PR is refused here. REST, because GitHub's GraphQL createPullRequest, which
// `gh pr create` uses, refuses a fine-grained token with only "Pull requests: write".
export function runAsMachine(io, { account, args, input }) {
  if (!isPullsPost(args))
    throw new Error(
      `The machine account only opens PRs: gh ${args.slice(0, 2).join(' ')} is refused.`,
    )
  try {
    return io.run('gh', args, { env: account.env, input })
  } catch (error) {
    throw new Error(
      `gh api POST ${args[3]} as the machine account failed: ${redacted(account, error)}`,
    )
  }
}

// Opens the PR as the machine account: { login, url }, or { reason } when GitHub refuses it after
// the token passed its check (an access the account lacks), so the person's command follows.
export function openAsMachine(io, { account, repo, branch, title, bodyFile }) {
  try {
    const body = io.readFile(bodyFile)
    const input = JSON.stringify({ title, head: branch, base: 'master', body })
    const args = ['api', '--method', 'POST', `repos/${repo}/pulls`, '--input', '-']
    const answer = runAsMachine(io, { account, args, input })
    const url = JSON.parse(answer).html_url
    if (!url) throw new Error(`GitHub gave no PR URL: "${answer.trim()}".`)

    return { login: account.login, url }
  } catch (error) {
    return {
      reason: `The machine account could not open the PR (${redacted(account, error)}): check its access (${BOOTSTRAP}).`,
    }
  }
}

function isPullsPost(args) {
  const [api, method, post, path, input, dash] = args

  return (
    args.length === 6 &&
    api === 'api' &&
    method === '--method' &&
    post === 'POST' &&
    /^repos\/[^/\s]+\/[^/\s]+\/pulls$/.test(path) &&
    input === '--input' &&
    dash === '-'
  )
}

function redacted(account, error) {
  return String(error?.message ?? error).replaceAll(account.env.GH_TOKEN, '***')
}

// The status line and headers, a blank line, the JSON body. Any failure counts as rejected and is
// never shown, so no message can carry the token.
function checkToken(io, env) {
  try {
    const output = io.run('gh', ['api', '--include', 'user'], { env })
    const [head, ...rest] = output.split(/\r?\n\r?\n/)
    const [status, ...headers] = head.split(/\r?\n/)
    if (!/^HTTP\/\S+\s+2\d\d\b/.test(status.trim())) return null
    const login = JSON.parse(rest.join('\n\n')).login
    if (!login) return null

    return { login, expiry: expiryOf(headers) }
  } catch {
    return null
  }
}

function expiryOf(headers) {
  const line = headers.find((h) => h.toLowerCase().startsWith(`${EXPIRATION}:`))
  const match = line
    ?.slice(EXPIRATION.length + 1)
    .trim()
    .match(STAMP)
  if (!match) return null

  const [, date, time, zone] = match
  const offset =
    !zone || /^(UTC|GMT|Z)$/i.test(zone) ? 'Z' : zone.replace(/^([+-]\d{2}):?(\d{2})$/, '$1:$2')
  const at = Date.parse(`${date}T${time}${offset}`)

  return Number.isNaN(at) ? null : { at, date }
}
