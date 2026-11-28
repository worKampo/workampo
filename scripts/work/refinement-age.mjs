// Whether a ticket's refinement still holds when it starts (docs/procedures/work.md#start).
const MAX_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000
const HEADING = '## Refinement'
const CHECK = [
  'The Definition of Ready (docs/process/definition-of-ready.md) still holds.',
  'The files and docs of the "Context" still say the same.',
  'The size still fits.',
]

export function findRefinement(comments, trustedAuthors) {
  return (
    comments.findLast(
      (c) =>
        (c.body ?? '').startsWith(HEADING) &&
        trustedAuthors.some((a) => a.login === c.user?.login && a.type === c.user?.type),
    ) ?? null
  )
}

export function refinementDate(comment) {
  return new Date(comment.updated_at ?? comment.created_at)
}

// Backticked repo-relative tokens with a slash or a file extension; a folder covers the files under
// it, a bare file name (no slash) matches that name in any folder. URLs, absolute or parent paths,
// globs and placeholders are not repo paths: git log rejects some of them. A leading `./` is dropped:
// git lists files without it.
const NOT_A_REPO_PATH = /^(\/|\.\.\/)|:\/\/|[*<>{}]/
export function namedPaths(body) {
  const tokens = [...(body ?? '').matchAll(/`([^`\s]+)`/g)].map((m) => m[1].replace(/^(\.\/)+/, ''))
  return [
    ...new Set(
      tokens.filter(
        (t) => !NOT_A_REPO_PATH.test(t) && (t.includes('/') || /\.[A-Za-z0-9]+$/.test(t)),
      ),
    ),
  ]
}

// The git pathspec of a named path: a bare file name matches in any folder.
export const pathspec = (path) => (path.includes('/') ? path : `:(glob)**/${path}`)

const covers = (path, file) =>
  path.includes('/')
    ? file === path || file.startsWith(path.endsWith('/') ? path : `${path}/`)
    : file.split('/').at(-1) === path

export function refinementAge({ comments, trustedAuthors, body, now, laterCommits }) {
  const comment = findRefinement(comments, trustedAuthors)
  if (!comment)
    return {
      ok: false,
      reasons: ['There is no "Refinement" comment by the project account or the agents.'],
      check: CHECK,
      comment: null,
    }
  const date = refinementDate(comment)
  const reasons = []
  const days = Math.floor((now - date) / DAY_MS)
  if (days >= MAX_DAYS) reasons.push(`The refinement is ${days} days old (${MAX_DAYS} at most).`)
  const paths = namedPaths(body)
  for (const commit of laterCommits) {
    if (new Date(commit.date) <= date) continue
    const touched = commit.files.filter((file) => paths.some((path) => covers(path, file)))
    if (touched.length)
      reasons.push(`master commit ${commit.sha.slice(0, 7)} touches ${touched.join(', ')}.`)
  }
  return reasons.length ? { ok: false, reasons, check: CHECK, comment } : { ok: true, comment }
}
