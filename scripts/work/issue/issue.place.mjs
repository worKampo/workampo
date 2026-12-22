import { actor } from '../github-cli/github-cli.mjs'
import { readSubIssues } from '../order/order.sub-issues.mjs'
import { placeSubIssue, positionProblems } from '../relations/relations.place.mjs'
import { isPrd } from './issue.checks.mjs'

const positioned = (args) => args.after !== undefined || args.first

// Problems of the requested placing, all before `gh issue create` so a refusal creates nothing.
// Returns the PRD's sub-issues (only read when a position is asked).
export function placementProblems(io, { args, config }) {
  if (args.parent === undefined) return { problems: [], children: [] }
  if (isPrd(args.labels)) return { problems: ['a PRD has no parent PRD (ADR-0094)'], children: [] }
  if (!positioned(args)) return { problems: [], children: [] }
  const children = readSubIssues(io, { config, prd: args.parent })
  const problems = positionProblems({ prd: args.parent, number: null, after: args.after, children })
  return { problems, children }
}

// Puts the new issue under its PRD. A dry run prints the writes with `<new>` and reads nothing.
export function placeNew(io, { args, config, number, children }) {
  const prd = args.parent
  const path = `repos/${config.github.repository}/issues/${prd}/sub_issues`
  const act = actor(args, io)
  if (positioned(args) && !args.dryRun)
    return placeSubIssue(io, { args, config, prd, number, parent: null, children })
  const id = args.dryRun
    ? '<new>'
    : io
        .run('gh', ['api', `repos/${config.github.repository}/issues/${number}`, '--jq', '.id'])
        .trim()
  act('gh', ['api', '-X', 'POST', path, '-F', `sub_issue_id=${id}`])
  const anchor = anchorOf(args, children)
  if (anchor)
    act('gh', ['api', '-X', 'PATCH', `${path}/priority`, '-F', `sub_issue_id=${id}`, '-F', anchor])
}

// before_id of the first sub-issue, or after_id of `m` unless the new issue (last) is already there.
function anchorOf(args, children) {
  if (args.first) return children[0] && `before_id=${children[0].id}`
  if (args.after === undefined || args.after === children.at(-1)?.number) return null
  return `after_id=${children.find((child) => child.number === args.after).id}`
}
