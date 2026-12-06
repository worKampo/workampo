import { actor, readComments } from '../github-cli.mjs'
import { writeProblems } from './write-rules.mjs'

const MILESTONES = ['MVP', 'Post-MVP']
const sizeOf = (labels) => labels.filter((label) => label.startsWith('size:'))

// Notes and PRDs have no size label (refinement: firm ticket or note).
const needsSize = ({ title, body }) =>
  !title.startsWith('[PRD]') && !body.startsWith('Pendiente de refinar')

function milestoneProblems(milestone) {
  if (!milestone) return [`milestone is required: ${MILESTONES.join(' or ')}`]
  return MILESTONES.includes(milestone)
    ? []
    : [`milestone "${milestone}" is not ${MILESTONES.join(' or ')}`]
}

// pending: a firm ticket whose proposed size waits for the person's confirmation (refinement),
// so it may have no size: yet, never two.
function sizeProblems({ title, body, labels, pending = false }) {
  const sizes = sizeOf(labels)
  if (sizes.length > 1) return [`exactly one size: label is needed, found ${sizes.length}`]
  return needsSize({ title, body }) && !sizes.length && !pending
    ? ['exactly one size: label is needed, found 0']
    : []
}

const textProblems = (where, text) => writeProblems(text).map((p) => `${where}: ${p}`)

function refuse(problems) {
  if (problems.length) throw new Error(`Refused:\n- ${problems.join('\n- ')}`)
}

// --dry-run prints its "Would run" lines, or with --json the object it would return.
function report(io, { args, data, line }) {
  if (args.json) io.log(JSON.stringify(args.dryRun ? { ...data, dryRun: true } : data))
  else if (!args.dryRun) io.log(line)
}

const optional = (flag, value) => (value === undefined ? [] : [flag, value])
const each = (flag, values) => values.flatMap((value) => [flag, value])

export function issueCreate(io, { args, config }) {
  const repo = config.github.repository
  const body = io.readFile(args.bodyFile)
  const refinement = args.refinementFile && io.readFile(args.refinementFile)
  refuse([
    ...milestoneProblems(args.milestone),
    ...sizeProblems({
      title: args.title,
      body,
      labels: args.labels,
      pending: refinement !== undefined,
    }),
    ...textProblems('title', args.title),
    ...textProblems('body', body),
    ...(refinement === undefined ? [] : textProblems('refinement', refinement)),
  ])
  const act = actor(args, io)
  const out = act('gh', [
    'issue',
    'create',
    '--repo',
    repo,
    '--title',
    args.title,
    '--body-file',
    args.bodyFile,
    '--milestone',
    args.milestone,
    ...each('--label', args.labels),
  ])
  const url = args.dryRun ? null : out.trim().split(/\s+/).at(-1)
  const number = args.dryRun ? null : Number(url.match(/\/issues\/(\d+)$/)?.[1])
  if (!args.dryRun && !Number.isFinite(number))
    throw new Error(`gh issue create printed no issue URL: ${out.trim()}`)
  if (args.refinementFile)
    try {
      act('gh', [
        'issue',
        'comment',
        String(number ?? '<new>'),
        '--repo',
        repo,
        '--body-file',
        args.refinementFile,
      ])
    } catch (error) {
      throw new Error(
        `Created #${number} (${url}) but its refinement comment failed: ${error.message}`,
      )
    }
  report(io, { args, data: { number, url }, line: `Created #${number}: ${url}` })
}

export function issueComment(io, { args, config }) {
  const repo = config.github.repository
  const [number] = args.numbers
  refuse(textProblems('body', io.readFile(args.bodyFile)))
  const act = actor(args, io)
  const firstLine = (text) => (text ?? '').split('\n')[0].trim()
  const bot = `${config.github.agentsApp.name}[bot]`
  const wanted = firstLine(io.readFile(args.bodyFile))
  const old = args.replace
    ? readComments(io, { repository: repo, number }).findLast(
        (c) => c.user?.login === bot && c.user.type === 'Bot' && firstLine(c.body) === wanted,
      )
    : undefined
  let url
  if (old) {
    act('gh', [
      'api',
      '-X',
      'PATCH',
      `repos/${repo}/issues/comments/${old.id}`,
      '-F',
      `body=@${args.bodyFile}`,
    ])
    url = old.html_url
  } else
    url =
      act('gh', [
        'issue',
        'comment',
        String(number),
        '--repo',
        repo,
        '--body-file',
        args.bodyFile,
      ]).trim() || null
  const replaced = Boolean(old)
  report(io, {
    args,
    data: { number, url, replaced },
    line: `${replaced ? 'Replaced' : 'Posted'} comment on #${number}: ${url}`,
  })
}

export function issueEdit(io, { args, config }) {
  const repo = config.github.repository
  const [number] = args.numbers
  const current = JSON.parse(
    io.run('gh', [
      'issue',
      'view',
      String(number),
      '--repo',
      repo,
      '--json',
      'title,body,labels,milestone',
    ]),
  )
  const added = args.labels
  // Only the confirmed size remains: adding one removes the issue's others.
  const dropped = [
    ...new Set([
      ...args.removeLabels,
      ...(sizeOf(added).length
        ? current.labels
            .map((l) => l.name)
            .filter((n) => n.startsWith('size:') && !added.includes(n))
        : []),
    ]),
  ]
  const result = {
    title: args.title ?? current.title,
    body: args.bodyFile ? io.readFile(args.bodyFile) : current.body,
    labels: [
      ...new Set([
        ...current.labels.map((l) => l.name).filter((n) => !dropped.includes(n)),
        ...added,
      ]),
    ],
  }
  refuse([
    ...(args.title === undefined ? [] : textProblems('title', args.title)),
    ...(args.bodyFile ? textProblems('body', result.body) : []),
    ...milestoneProblems(args.milestone ?? current.milestone?.title),
    // A ticket still waiting for its size may stay without one; one that has a size keeps it.
    ...sizeProblems({
      ...result,
      pending: !sizeOf(current.labels.map((l) => l.name)).length,
    }),
  ])
  const out = actor(args, io)('gh', [
    'issue',
    'edit',
    String(number),
    '--repo',
    repo,
    ...optional('--title', args.title),
    ...optional('--body-file', args.bodyFile),
    ...optional('--milestone', args.milestone),
    ...each('--add-label', added),
    ...each('--remove-label', dropped),
  ])
  const url = out.trim() || `https://github.com/${repo}/issues/${number}`
  report(io, { args, data: { number, url }, line: `Edited #${number}: ${url}` })
}
