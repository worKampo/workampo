// `pnpm work review`: the PR's size, read before proposing the backup reviewer.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { reviewableFiles } from '../coderabbit/_shared/limit.mjs'
import { tryRun } from '../github-cli/github-cli.mjs'
import { ghList } from '../review/review.reviewers.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

// The PR's size, read only when the backup reviewer is about to be proposed, since Sourcery skips
// large PRs too: its reviewable files (CodeRabbit's limit) and the characters of its diff (Sourcery's);
// null characters when GitHub does not give the diff.
export function readSize(io, { repository, number }) {
  const files = ghList(io, {
    path: `repos/${repository}/pulls/${number}/files`,
    jq: '.[] | {filename}',
  }).map((file) => file.filename)
  let text = ''
  try {
    text = io.readFile(join(ROOT, '.coderabbit.yaml'))
  } catch {}

  const diff = tryRun(io, {
    command: 'gh',
    args: [
      'api',
      `repos/${repository}/pulls/${number}`,
      '-H',
      'Accept: application/vnd.github.diff',
    ],
  })

  return { files: reviewableFiles(files, text).length, chars: diff?.length ?? null }
}
