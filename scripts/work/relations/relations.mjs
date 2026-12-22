import { actor } from '../github-cli/github-cli.mjs'
import { isPrd } from '../issue/issue.checks.mjs'
import { readSubIssues } from '../order/order.sub-issues.mjs'
import { placeSubIssue, positionProblems } from './relations.place.mjs'

const gh = (io, args) => io.run('gh', args).trim()

function refuse(problems) {
  if (problems.length) throw new Error(`Refused:\n- ${problems.join('\n- ')}`)
}

// --dry-run prints its "Would run" lines, or with --json the object it would return.
function report(io, { args, data, line }) {
  if (args.json) io.log(JSON.stringify(args.dryRun ? { ...data, dryRun: true } : data))
  else if (!args.dryRun) io.log(line)
}

function removeBlock(io, { args, repo, number, by, present }) {
  if (present) {
    const id = gh(io, ['api', `${repo}/issues/${by}`, '--jq', '.id'])
    actor(args, io)('gh', [
      'api',
      '-X',
      'DELETE',
      `${repo}/issues/${number}/dependencies/blocked_by/${id}`,
    ])
  }
  report(io, {
    args,
    data: { number, blockedBy: by, removed: present },
    line: present
      ? `#${number} is no longer blocked by #${by}`
      : `#${number} was not blocked by #${by}`,
  })
}

export function block(io, { args, config }) {
  const repo = `repos/${config.github.repository}`
  const [number] = args.numbers
  const by = args.by
  refuse(number === by ? [`#${number} cannot block itself`] : [])
  // One number per line across every page.
  const blockers = gh(io, [
    'api',
    '--paginate',
    `${repo}/issues/${number}/dependencies/blocked_by`,
    '--jq',
    '.[].number',
  ])
    .split(/\s+/)
    .filter(Boolean)
    .map(Number)
  const present = blockers.includes(by)
  if (args.remove) return removeBlock(io, { args, repo, number, by, present })
  const added = !present
  if (added) {
    const id = gh(io, ['api', `${repo}/issues/${by}`, '--jq', '.id'])
    actor(args, io)('gh', [
      'api',
      '-X',
      'POST',
      `${repo}/issues/${number}/dependencies/blocked_by`,
      '-F',
      `issue_id=${id}`,
    ])
  }
  report(io, {
    args,
    data: { number, blockedBy: by, added },
    line: added
      ? `#${number} is now blocked by #${by}`
      : `#${number} was already blocked by #${by}`,
  })
}

const labelsOf = (io, { repo, number }) =>
  gh(io, ['api', `${repo}/issues/${number}`, '--jq', '[.labels[].name] | join(" ")'])
    .split(/\s+/)
    .filter(Boolean)

// --move: the refusals before any write. Only a ticket moves, and only to a PRD (ADR-0094).
function moveProblems(io, { repo, prd, number }) {
  const problems = []
  if (isPrd(labelsOf(io, { repo, number })))
    problems.push(`#${number} is a PRD: a PRD has no parent`)
  if (!isPrd(labelsOf(io, { repo, number: prd }))) problems.push(`#${prd} is not a PRD`)
  return problems
}

export function subIssue(io, { args, config }) {
  const repo = `repos/${config.github.repository}`
  const [prd, number] = args.numbers
  let parent = null
  try {
    parent = Number(gh(io, ['api', `${repo}/issues/${number}/parent`, '--jq', '.number']))
  } catch {
    // An error such as a 404 means the issue has no parent.
  }
  const move = Boolean(args.move)
  if (move) refuse(moveProblems(io, { repo, prd, number }))
  if (args.after !== undefined || args.first)
    return positioned(io, { args, config, prd, number, parent })
  refuse(
    parent && parent !== prd && !move
      ? [`#${number} already belongs to #${parent}: to change its PRD, add --move`]
      : [],
  )
  const added = parent !== prd
  if (added) {
    const id = gh(io, ['api', `${repo}/issues/${number}`, '--jq', '.id'])
    actor(args, io)('gh', [
      'api',
      '-X',
      'POST',
      `${repo}/issues/${prd}/sub_issues`,
      '-F',
      `sub_issue_id=${id}`,
      ...(move && parent ? ['-F', 'replace_parent=true'] : []),
    ])
  }
  report(io, {
    args,
    data: { prd, number, added, ...(move ? { from: parent || null } : {}) },
    line: added ? addedLine({ prd, number, parent, move }) : `#${number} was already under #${prd}`,
  })
}

function addedLine({ prd, number, parent, move }) {
  return move && parent
    ? `#${number} moved from #${parent} to #${prd}`
    : `#${number} is now a sub-issue of #${prd}`
}

function positioned(io, { args, config, prd, number, parent }) {
  const children = readSubIssues(io, { config, prd })
  refuse(positionProblems({ prd, number, parent, after: args.after, children, move: args.move }))
  const { added, moved } = placeSubIssue(io, { args, config, prd, number, parent, children })
  const where = args.first ? 'first' : `after #${args.after}`
  let line = `#${number} was already ${where} in #${prd}`
  if (added) line = `${addedLine({ prd, number, parent, move: args.move })}, ${where}`
  else if (moved) line = `#${number} moved ${where} in #${prd}`
  report(io, {
    args,
    data: {
      prd,
      number,
      added,
      moved,
      ...(args.first ? { first: true } : { after: args.after }),
      ...(args.move ? { from: parent || null } : {}),
    },
    line,
  })
}
