// Note 618: before the PR, `pnpm work review --reviewer-clean [security] <sha>` (no PR number)
// records the reviewer's clean pass of Verify in the folder's .work/passes-<n>.md, git-ignored and
// named by the ticket, at the head it saw. `pnpm work pr` refuses a pass of another head and posts
// the ones of its head on the PR, where `pnpm work merge` reads them. In T#594 the PR was called
// ready with the spec pass of an older head.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ticketFromBranch } from '../../github-cli.mjs'
import { passText, reviewerClean } from './clean.mjs'

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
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
  if (text.split(/\r?\n/).includes(line))
    return io.log(`The reviewer pass at ${head.slice(0, 7)} is already in ${passesFileOf(number)}.`)
  if (dryRun) return io.log(`Would add to ${passesFileOf(number)}: ${line}`)
  io.writeFile(path, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`)
  io.log(`Recorded in ${passesFileOf(number)}: ${line}`)
}

// N#580: a pass still holds when, since it, only master's merges came in and they touched only docs.
function onlyMasterDocs(io, sha) {
  try {
    const own = io.run('git', ['rev-list', '--no-merges', `${sha}..HEAD`, '^origin/master']).trim()
    const files = io.run('git', ['diff', '--name-only', sha, 'HEAD']).split(/\r?\n/).filter(Boolean)
    return !own && files.every((file) => DOC.test(file))
  } catch {
    return false
  }
}

/**
 * The recorded passes that hold at the head, after `pnpm work pr` merged master: refuses when a kind
 * was recorded only at another head. With no file there is nothing to check.
 */
export function headPasses(io, { number, dryRun }) {
  const path = join(ROOT, passesFileOf(number))
  if (!io.exists(path)) return []
  const head = headOf(io)
  const passes = parsePasses(io.readFile(path))
  const kinds = [...new Set(passes.map((pass) => pass.kind))]
  const held = []
  const stale = []
  for (const kind of kinds) {
    const ofKind = passes.filter((pass) => pass.kind === kind)
    if (ofKind.some((pass) => pass.sha === head)) held.push(kind)
    else {
      const last = ofKind.at(-1).sha
      if (!onlyMasterDocs(io, last)) stale.push({ kind, sha: last })
      else {
        held.push(kind)
        io.log(
          `Since ${last.slice(0, 7)} master brought only docs: its ${kindName(kind)} reviewer pass holds at ${head.slice(0, 7)}.`,
        )
      }
    }
  }
  if (stale.length)
    throw new Error(
      `${stale.map(({ kind, sha }) => `The ${kindName(kind)} reviewer pass is of ${sha.slice(0, 7)}`).join('; ')}, not of the head ${head.slice(0, 7)}: review the head again and record it with pnpm work review --reviewer-clean [security] <sha>. Nothing was checked, committed or pushed.`,
    )
  const lines = held.map((kind) => passText(head, kind))
  if (!dryRun) io.writeFile(path, `${lines.join('\n')}\n`)
  return held
}

/** Posts the passes held at the head on the PR, as `--reviewer-clean` would; a failure only warns. */
export function postPasses(io, { kinds, repository, number, config, dryRun }) {
  const head = kinds.length ? headOf(io) : null
  for (const kind of kinds)
    try {
      reviewerClean({ io, repository, number, config, kind: kind ?? true, seen: head, dryRun })
    } catch (error) {
      io.warn(
        `The ${kindName(kind)} reviewer pass was not posted on PR #${number}: ${error.message}`,
      )
    }
}
