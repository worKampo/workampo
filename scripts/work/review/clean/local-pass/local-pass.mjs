// Note 618: before the PR, `pnpm work review --reviewer-clean [security] <sha>` (no PR number)
// records the reviewer's clean pass of Verify in the folder's .work/passes-<n>.md, git-ignored and
// named by the ticket, at the head it saw. `pnpm work pr` refuses a pass of another head and posts
// the ones of its head on the PR, where `pnpm work merge` reads them; its own commit that removes
// .work/ before the PR keeps them. In T#594 the PR was called ready with the spec pass of an older head.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ticketFromBranch } from '../../../github-cli/github-cli.mjs'
import { removalMessage } from '../../../pr/pr-temporaries/pr-temporaries.mjs'
import { passText, reviewerClean } from '../clean.mjs'

const ROOT = fileURLToPath(new URL('../../../../../', import.meta.url))
const PASS_LINE = /^Reviewer pass(?: \(([a-z]+)\))?: clean at ([0-9a-f]{40})$/
const DOC = /\.md$/i

export const passesFileOf = (number) => `.work/passes-${number}.md`
const kindName = (kind) => kind ?? 'plain'

/** The recorded passes, `kind` null for the plain one. */
export function parsePasses(text) {
  return (text ?? '')
    .split(/\r?\n/)
    .map((line) => PASS_LINE.exec(line.trim()))
    .filter(Boolean)
    .map(([, kind, sha]) => ({ kind: kind ?? null, sha }))
}

const headOf = (io) => io.run('git', ['rev-parse', 'HEAD']).trim().toLowerCase()

export function recordLocalPass(io, { kind, seen, dryRun }) {
  const branch = io.run('git', ['branch', '--show-current']).trim()
  const number = ticketFromBranch(branch)
  if (!number) throw new Error(`"${branch}" is not a ticket branch: give the PR number.`)
  const head = headOf(io)
  if (seen.toLowerCase() !== head)
    throw new Error(
      `The head is ${head.slice(0, 7)}, not ${seen.slice(0, 7)}, the one the reviewer saw: review it again. Nothing was recorded.`,
    )
  if (io.run('git', ['status', '--porcelain']).trim())
    throw new Error(
      'There are uncommitted changes the reviewer did not see: commit them and review again.',
    )
  const path = join(ROOT, passesFileOf(number))
  const text = io.exists(path) ? io.readFile(path) : ''
  const line = passText(head, kind === true ? null : kind)
  if (kind !== true && !text.split(/\r?\n/).includes(passText(head, null)))
    io.warn(
      `No plain reviewer pass at ${head.slice(0, 7)} in ${passesFileOf(number)}: merge needs both.`,
    )
  if (text.split(/\r?\n/).includes(line))
    return io.log(`The reviewer pass at ${head.slice(0, 7)} is already in ${passesFileOf(number)}.`)
  if (dryRun) return io.log(`Would add to ${passesFileOf(number)}: ${line}`)
  io.writeFile(path, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`)
  io.log(`Recorded in ${passesFileOf(number)}: ${line}`)
}

// A pass still holds when, since it, only master's merges came in and touched only docs (N#580), and
// `pnpm work pr`'s own commit, which removes .work/ and tags the living specs (note 618).
function holdsSince(io, { sha, number }) {
  try {
    const own = io
      .run('git', ['log', '--no-merges', '--format=%s', `${sha}..HEAD`, '^origin/master'])
      .split(/\r?\n/)
      .filter(Boolean)
    const files = io.run('git', ['diff', '--name-only', sha, 'HEAD']).split(/\r?\n/).filter(Boolean)
    return (
      own.every((subject) => subject === removalMessage(number)) &&
      files.every((file) => DOC.test(file) || file.startsWith('.work/'))
    )
  } catch {
    return false
  }
}

/**
 * The recorded passes that hold at the head, after `pnpm work pr` merged master, and that head:
 * refuses when a kind was recorded only at another head; `strict` false (a rerun with the PR open)
 * only warns and leaves that kind out. With no file there is nothing to check.
 */
export function headPasses(io, { number, dryRun, strict = true }) {
  const path = join(ROOT, passesFileOf(number))
  if (!io.exists(path)) return { kinds: [], seen: null, ticket: number }
  const head = headOf(io)
  const passes = parsePasses(io.readFile(path))
  const kinds = [...new Set(passes.map((pass) => pass.kind))]
  const held = []
  const stale = []
  for (const kind of kinds) {
    const last = passes.filter((pass) => pass.kind === kind).at(-1).sha
    if (passes.some((pass) => pass.kind === kind && pass.sha === head)) held.push(kind)
    else if (!holdsSince(io, { sha: last, number })) stale.push({ kind, sha: last })
    else {
      held.push(kind)
      io.log(
        `Since ${last.slice(0, 7)} only master's docs or this PR's removal of .work came in: its ${kindName(kind)} reviewer pass holds at ${head.slice(0, 7)}.`,
      )
    }
  }
  const staleText = stale
    .map(({ kind, sha }) => `The ${kindName(kind)} reviewer pass is of ${sha.slice(0, 7)}`)
    .join('; ')
  const again =
    'review the head again and record it with pnpm work review --reviewer-clean [security] <sha>'
  if (stale.length && strict)
    throw new Error(
      `${staleText}, not of the head ${head.slice(0, 7)}: ${again}. Nothing was checked, committed or pushed.`,
    )
  if (stale.length)
    io.warn(`${staleText}, not of the head ${head.slice(0, 7)}: not posted; ${again}.`)
  const lines = held.map((kind) => passText(head, kind))
  if (!dryRun && held.length) io.writeFile(path, `${lines.join('\n')}\n`)
  return { kinds: held, seen: head, ticket: number }
}

/**
 * Posts on the PR, as `--reviewer-clean` would, the passes headPasses held at `seen`, at the PR's head
 * when only `pnpm work pr`'s own commit came in since; a failure only warns.
 */
export function postPasses(io, { passes, repository, number, config, dryRun }) {
  const { kinds, seen, ticket } = passes
  if (!kinds.length) return
  const head = headOf(io)
  if (head !== seen && !holdsSince(io, { sha: seen, number: ticket }))
    return io.warn(
      `The head moved from ${seen.slice(0, 7)} to ${head.slice(0, 7)}: the reviewer passes were not posted on PR #${number}.`,
    )
  for (const kind of kinds)
    try {
      reviewerClean({ io, repository, number, config, kind: kind ?? true, seen: head, dryRun })
    } catch (error) {
      io.warn(
        `The ${kindName(kind)} reviewer pass was not posted on PR #${number}: ${error.message}`,
      )
    }
}
