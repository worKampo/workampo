// No `.work/` file and no `@wip(` in the living specs of what reaches master (ADR-0092). A ticket
// delivered in several PRs keeps its own `@wip(#n)` until the last one: while issue n is open and
// carries the label `pr:more`, a spec line whose every `@wip(` is `@wip(#n)` of such tickets passes,
// on any branch, since a merged part leaves its `@wip(#n)` on master for every later branch.
import { carriesPrMore } from '../../../work/parts/parts.mjs'

export const name = 'Temporaries'

const isSpec = (file) =>
  file.startsWith('modules/_core/docs/') && file !== 'modules/_core/docs/README.md'

const notFound = (error) => /HTTP 404/.test(`${error.stderr ?? ''}${error.message}`)

// The tickets the line's `@wip(#n)` name, or null when one `@wip(` has any other shape.
function wipTickets(text) {
  const all = text.match(/@wip[(]/g) ?? []
  const named = [...text.matchAll(/@wip[(]#([1-9]\d*)[)]/g)].map(([, n]) => Number(n))
  return all.length > 0 && named.length === all.length ? named : null
}

// keeps(n): whether ticket n's `@wip(#n)` may stay.
export function temporaryErrors({ tree, wipHits, keeps = () => false }) {
  return [
    ...tree.filter((file) => file.startsWith('.work/')).map((file) => `${file} must be deleted`),
    ...wipHits
      .filter((hit) => isSpec(hit.file))
      .filter((hit) => !wipTickets(hit.text ?? '')?.every(keeps))
      .map((hit) => `${hit.file}:${hit.line}: @wip must become @issue`),
  ]
}

// Whether issue n is an open ticket (not a pull request) carrying `pr:more`; each issue read once,
// only when a spec line names it. A missing issue keeps nothing; any other failure stops the check.
function keepsOf(ctx) {
  const read = new Map()
  return (n) => {
    if (!read.has(n)) read.set(n, carriesMore(ctx, n))
    return read.get(n)
  }
}

function carriesMore(ctx, n) {
  let issue
  try {
    issue = JSON.parse(
      ctx.gh([
        'api',
        `repos/${ctx.repo}/issues/${n}`,
        '--jq',
        '{state, labels: [.labels[].name], pull: (.pull_request != null)}',
      ]),
    )
  } catch (error) {
    if (notFound(error)) return false
    throw error
  }
  return issue.state === 'open' && !issue.pull && carriesPrMore(issue.labels)
}

export function check(ctx) {
  const hits = ctx.grep('@wip[(]', ['modules/_core/docs'])
  return { errors: temporaryErrors({ tree: ctx.tree(), wipHits: hits, keeps: keepsOf(ctx) }) }
}
