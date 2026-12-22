import { actor } from '../github-cli/github-cli.mjs'

const gh = (io, args) => io.run('gh', args).trim()

// The refusals of a position, all before any write: `children` are the PRD's sub-issues in order.
export function positionProblems({ prd, number, parent, after, children, move }) {
  const problems = []
  if (parent && parent !== prd && !move)
    problems.push(`#${number} already belongs to #${parent}: to change its PRD, add --move`)
  if (after === number) problems.push(`#${number} cannot go after itself`)
  else if (after !== undefined && !children.some((child) => child.number === after))
    problems.push(`#${after} is not a sub-issue of #${prd}`)
  return problems
}

// Makes `number` a sub-issue of `prd` when it is not yet, then moves it to its position unless it
// is already there. Shared by `sub-issue` and `issue create --parent`.
export function placeSubIssue(io, { args, config, prd, number, parent, children }) {
  const repo = `repos/${config.github.repository}`
  const { after, first } = args
  const act = actor(args, io)
  const added = parent !== prd
  const id =
    children.find((child) => child.number === number)?.id ??
    gh(io, ['api', `${repo}/issues/${number}`, '--jq', '.id'])
  if (added)
    act('gh', [
      'api',
      '-X',
      'POST',
      `${repo}/issues/${prd}/sub_issues`,
      '-F',
      `sub_issue_id=${id}`,
      ...(args.move && parent ? ['-F', 'replace_parent=true'] : []),
    ])
  const order = added ? [...children, { number, id }] : children
  const at = order.findIndex((child) => child.number === number)
  const inPlace = first ? at === 0 : order[at - 1]?.number === after
  const moved = !inPlace
  if (moved) {
    const anchor = first
      ? `before_id=${order[0].id}`
      : `after_id=${children.find((child) => child.number === after).id}`
    act('gh', [
      'api',
      '-X',
      'PATCH',
      `${repo}/issues/${prd}/sub_issues/priority`,
      '-F',
      `sub_issue_id=${id}`,
      '-F',
      anchor,
    ])
  }
  return { added, moved }
}
