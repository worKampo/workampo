import { actor } from '../github-cli.mjs'

const gh = (io, args) => io.run('gh', args).trim()

function refuse(problems) {
  if (problems.length) throw new Error(`Refused:\n- ${problems.join('\n- ')}`)
}

// --dry-run prints its "Would run" lines, or with --json the object it would return.
function report(io, { args, data, line }) {
  if (args.json) io.log(JSON.stringify(args.dryRun ? { ...data, dryRun: true } : data))
  else if (!args.dryRun) io.log(line)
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
  const added = !blockers.includes(by)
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

export function subIssue(io, { args, config }) {
  const repo = `repos/${config.github.repository}`
  const [prd, number] = args.numbers
  let parent = null
  try {
    parent = Number(gh(io, ['api', `${repo}/issues/${number}/parent`, '--jq', '.number']))
  } catch {
    // An error such as a 404 means the issue has no parent.
  }
  refuse(parent && parent !== prd ? [`#${number} already belongs to #${parent}`] : [])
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
    ])
  }
  report(io, {
    args,
    data: { prd, number, added },
    line: added
      ? `#${number} is now a sub-issue of #${prd}`
      : `#${number} was already under #${prd}`,
  })
}
