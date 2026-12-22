// The machine account opens the PR in the no-customers mode and asks CodeRabbit's review on it:
// CodeRabbit reviews a member's PR, not a bot's, and ignores a bot's request. Its token stays in
// this file's functions and travels only in a child's env.
import { homedir } from 'node:os'
import { join } from 'node:path'

const SHOWN_PATH = '~/.workampo/agent-pr-token'
const BOOTSTRAP = 'docs/process/bootstrap.md'
const EXPIRATION = 'github-authentication-token-expiration'
const WARN_WITHIN = 7 * 24 * 60 * 60 * 1000
export const REQUEST = '@coderabbitai review'
// Each segment starts with a letter, digit, _ or -: never `.` nor `..`.
const SEGMENT = '[\\w-][\\w.-]*'
const COMMENTS = new RegExp(`^repos/${SEGMENT}/${SEGMENT}/issues/\\d+/comments$`)
const STAMP = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*(UTC|GMT|Z|[+-]\d{2}:?\d{2})?$/i

// A usable token gives { login, env, warning? }; otherwise { reason }, the line the person reads.
// With github.machineAccount in the config, a token of another account is refused.
export function machineAccount(io, config) {
  const path = join(homedir(), '.workampo', 'agent-pr-token')
  let token = ''
  try {
    token = io.exists(path) ? io.readFile(path).trim() : ''
  } catch {
    // The error could quote the file: only the shown path leaves this function.
    return {
      reason: `The machine account token in ${SHOWN_PATH} could not be read: check the file (${BOOTSTRAP}).`,
    }
  }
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

  const expected = config?.github?.machineAccount
  if (expected && answer.login !== expected)
    return {
      reason: `The token in ${SHOWN_PATH} belongs to ${answer.login}, not to the machine account ${expected} (github.machineAccount in project.yaml).`,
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

// The two calls the account may make (ADR-0093): open a PR, and comment exactly REQUEST on one.
// The create call has exactly the shape pr.mjs builds: these flags, in this order, each with one value.
const CREATE = [
  'pr',
  'create',
  '--repo',
  null,
  '--base',
  'master',
  '--head',
  null,
  '--title',
  null,
  '--body-file',
  null,
]
const TITLE = CREATE.indexOf('--title') + 1
// A value is any string, the title even with a leading dash; the others never look like a flag.
const isValue = (arg, i) => typeof arg === 'string' && (i === TITLE || !arg.startsWith('-'))
const isCreate = (args) =>
  args.length === CREATE.length &&
  CREATE.every((part, i) => (part === null ? isValue(args[i], i) : args[i] === part))
const isRequest = (args) =>
  args.length === 6 &&
  args[0] === 'api' &&
  args[1] === '--method' &&
  args[2] === 'POST' &&
  COMMENTS.test(args[3]) &&
  args[4] === '-f' &&
  args[5] === `body=${REQUEST}`

// gh's own error could quote what it was given: only a redacted message leaves this function.
// Any gh command but those two is refused here.
export function runAsMachine(io, { account, args }) {
  if (!isCreate(args) && !isRequest(args))
    throw new Error(
      `The machine account only opens PRs and asks CodeRabbit's review on them: gh ${args[0]} ${args[1]} is refused.`,
    )
  try {
    return io.run('gh', args, { env: account.env })
  } catch (error) {
    const message = String(error?.message ?? error).replaceAll(account.env.GH_TOKEN, '***')
    throw new Error(`gh ${args[0]} ${args[1]} as the machine account failed: ${message}`)
  }
}

// Opens the PR as the machine account: the account with its { url }, or { reason } when GitHub
// refuses it after the token passed its check (an access the account lacks), so the person's
// command follows.
export function openAsMachine(io, { account, args }) {
  try {
    return { ...account, url: runAsMachine(io, { account, args }).trim() }
  } catch (error) {
    return {
      reason: `The machine account could not open the PR (${error.message}): check that the account is a member of the organization and that its token's Resource owner is the organization, with this repo selected and approved (${BOOTSTRAP}).`,
    }
  }
}

// Comments REQUEST, as the machine account, on a PR it opened: its author is read as the App
// first, so the account never comments on anyone else's PR. Gives { isAsked: true } or { reason }.
export function askAsMachine(io, { account, repository, number }) {
  const pr = `repos/${repository}/pulls/${number}`
  let author
  try {
    author = io.run('gh', ['api', pr, '--jq', '.user.login']).trim()
  } catch (error) {
    return {
      reason: `The author of PR #${number} could not be read as the App (${error.message}): the machine account does not ask the review without it.`,
    }
  }
  if (author !== account.login)
    return {
      reason: `PR #${number} was opened by ${author}, not by the machine account ${account.login}: it does not ask the review there.`,
    }
  const args = ['api', '--method', 'POST', `repos/${repository}/issues/${number}/comments`]
  try {
    runAsMachine(io, { account, args: [...args, '-f', `body=${REQUEST}`] })
  } catch (error) {
    return {
      reason: `The machine account could not comment ${REQUEST} on PR #${number} (${error.message}): its token needs «Pull requests: Read and write» (${BOOTSTRAP}).`,
    }
  }

  return { isAsked: true }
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
