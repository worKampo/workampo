// No `.work/` file and no `@wip(` in the living specs of what reaches master (ADR-0092). A ticket
// delivered in several PRs keeps its own `@wip(#n)` until the last one: while its issue carries the
// label `pr:more`, a spec line whose every `@wip(` is `@wip(#n)` of the branch's ticket passes.
import { carriesPrMore } from '../../work/parts/parts.mjs'

export const name = 'Temporaries'

const isSpec = (file) =>
  file.startsWith('modules/_core/docs/') && file !== 'modules/_core/docs/README.md'

// Every `@wip(` of the line names exactly `#ticket`: one more of any other shape keeps it an error.
function onlyWipOf(text, ticket) {
  const all = text.match(/@wip[(]/g) ?? []
  const own = [...text.matchAll(/@wip[(]#(\d+)[)]/g)].filter(([, n]) => n === String(ticket))
  return all.length > 0 && own.length === all.length
}

// keepWipOf: the ticket whose `@wip(#n)` may stay, or null.
export function temporaryErrors({ tree, wipHits, keepWipOf = null }) {
  return [
    ...tree.filter((file) => file.startsWith('.work/')).map((file) => `${file} must be deleted`),
    ...wipHits
      .filter((hit) => isSpec(hit.file))
      .filter((hit) => keepWipOf == null || !onlyWipOf(hit.text ?? '', keepWipOf))
      .map((hit) => `${hit.file}:${hit.line}: @wip must become @issue`),
  ]
}

// The issue is read only when a spec keeps an `@wip(#n)` of the branch's ticket.
function keptTicket(ctx, hits) {
  const { ticket } = ctx
  if (!ticket || !hits.some((hit) => isSpec(hit.file) && onlyWipOf(hit.text ?? '', ticket)))
    return null
  const issue = ctx.issue()
  return issue && !issue.pull && carriesPrMore(issue.labels) ? ticket : null
}

export function check(ctx) {
  const hits = ctx.grep('@wip[(]', ['modules/_core/docs'])
  return {
    errors: temporaryErrors({ tree: ctx.tree(), wipHits: hits, keepWipOf: keptTicket(ctx, hits) }),
  }
}
