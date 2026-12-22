import { showSize } from '../coderabbit/size/size.mjs'
import { actor, latestProgress, PROGRESS_HEADING, readComments } from '../github-cli/github-cli.mjs'
import { refuse, textProblems } from '../issue/issue.checks.mjs'
import { layerProgress } from './layer/layer.mjs'

// From `pnpm work pr` on, the PR's "Progress" comment is the ticket's state and `.work/PROGRESS.md`
// is gone (docs/procedures/progress.md): this edits the App's newest one, or posts the first.
// With no number, before the PR, it is the close of a layer (layer.mjs).
export function progress(io, { args, config }) {
  const repo = config.github.repository
  const [number] = args.numbers
  if (number === undefined) {
    if (args.bodyFile)
      throw new Error(
        'progress takes --body-file only with the PR number: progress <pr> --body-file <f>.',
      )
    return layerProgress(io, { args, config })
  }
  if (!args.bodyFile) throw new Error('progress needs --body-file.')
  const body = io.readFile(args.bodyFile)
  const firstLine = (body ?? '').split('\n')[0]
  refuse([
    ...(PROGRESS_HEADING.test(firstLine)
      ? []
      : [`body: the first line must be the "# Progress" heading, not "${firstLine.trim()}".`]),
    ...textProblems('body', body),
  ])
  // An issue number would edit that issue's Progress comment (a PRD's): only a PR is taken.
  if (!isPr(io, { repo, number })) throw new Error(`#${number} is not a pull request.`)
  const act = actor(args, io)
  const app = config.github.agentsApp.name
  const old = latestProgress(readComments(io, { repository: repo, number }), [
    { login: `${app}[bot]`, type: 'Bot' },
  ])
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
        'pr',
        'comment',
        String(number),
        '--repo',
        repo,
        '--body-file',
        args.bodyFile,
      ]).trim() || null
  const data = { number, url, replaced: Boolean(old) }
  if (args.json) io.log(JSON.stringify(args.dryRun ? { ...data, dryRun: true } : data))
  else if (!args.dryRun)
    io.log(`${old ? 'Updated' : 'Posted'} the Progress comment of PR #${number}: ${url}`)
  if (!args.json) showSize(io)
}

function isPr(io, { repo, number }) {
  try {
    return (
      io.run('gh', ['api', `repos/${repo}/pulls/${number}`, '--jq', '.number']).trim() ===
      String(number)
    )
  } catch {
    return false
  }
}
