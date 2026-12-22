// Closes the tickets of a merge once its staging deploy and smoke are green, Worker or not: in
// pre-launch mode no observation window closes them (ADR-0092). A ticket with more PRs to come
// (label `pr:more`) or with an open PR of its branch stays open: the merge was one of its PRs, not
// its last.
// Usage: close-unobserved.mjs <sha> [<from>]
// gh reads GH_TOKEN from the environment; the token never goes in arguments.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { observationAuthors } from '../../observation/_shared/tickets.mjs'
import {
  messagesLogArgs,
  parseRefs,
  postComments,
} from '../../smoke/smoke.verification-comment.mjs'
import { moveCard } from '../../work/board/_shared/move-card.mjs'
import { readComments } from '../../work/github-cli/github-cli.mjs'
import { carriesPrMore, PR_MORE, readOpenPr } from '../../work/parts/parts.mjs'
import { run } from '../deploy.run.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const USAGE = 'Usage: node scripts/deploy/close-unobserved/close-unobserved.mjs <sha> [<from>]'
const FULL_SHA = /^[0-9a-f]{40}$/
const TEXT = 'Staging y su smoke en verde: se cierra (ADR-0092, modo prelanzamiento)'

const marker = (sha) => `<!-- adr-0083-staging:${sha} -->`

// Both come from the workflow (`from` from a Worker's /health): only full SHAs reach git.
export function parseArgs(argv) {
  const [sha, from = '', ...rest] = argv
  if (!FULL_SHA.test(sha ?? '') || (from && !FULL_SHA.test(from)) || rest.length)
    throw new Error(USAGE)
  return { sha, from }
}

// Returns the tickets that failed; a failure never closes a ticket.
export async function closeUnobserved({ sha, from }, io) {
  const numbers = parseRefs(io.run('git', messagesLogArgs(sha, from)))
  const body = `${TEXT}\n\n${marker(sha)}`
  return postComments(numbers, (number) => {
    const issue = io.issue(number)
    // The issues endpoint also returns pull requests, which are not tickets.
    if (issue.pull_request) return io.log(`#${number}: a pull request, not a ticket.`)
    if (issue.state !== 'open') return io.log(`#${number}: already closed.`)
    // Read before any write: no comment, no close and no card move for a ticket with more PRs.
    if (carriesPrMore(issue.labels))
      return io.log(`#${number}: carries ${PR_MORE}, more PRs to come: left open.`)
    // The last PR loses pr:more before it merges; a read that fails throws: a failure, no close.
    const pr = io.openPr(number)
    if (pr) return io.log(`#${number}: its open PR ${pr.url} is not merged yet: left open.`)
    const marked = io
      .comments(number)
      .some(
        (c) =>
          (c.body ?? '').includes(marker(sha)) &&
          io.authors.some((a) => a.login === c.user?.login && a.type === c.user?.type),
      )
    if (!marked) io.comment(number, body)
    io.close(number, 'completed')
    io.log(`#${number}: closed, staging is green.`)
    io.moveToDone(number, issue.html_url)
  })
}

const gh = (args, { input, env } = {}) =>
  execFileSync('gh', args, {
    cwd: ROOT,
    env,
    encoding: 'utf8',
    input,
    stdio: [input == null ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  })

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
  try {
    const config = parse(readFileSync(join(ROOT, 'project.yaml'), 'utf8'))
    const { repository } = config.github
    const ghIo = {
      // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
      run: (_, args, options) => gh(args, { env: options?.env }),
      log: console.log,
      warn: console.error,
      env: process.env,
    }
    // git log stops at a shallow boundary without failing: a commit of from..sha would be missed.
    if (run('git', ['rev-parse', '--is-shallow-repository']).trim() === 'true')
      throw new Error('The checkout is shallow: check out the full history (fetch-depth: 0).')
    const failed = await closeUnobserved(args, {
      run,
      authors: observationAuthors(config),
      issue: (number) => JSON.parse(gh(['api', `repos/${repository}/issues/${number}`])),
      openPr: (number) => readOpenPr(gh, { number, repository }),
      comments: (number) => readComments(ghIo, { repository, number }),
      comment: (number, body) =>
        gh(['issue', 'comment', String(number), '--repo', repository, '--body-file', '-'], {
          input: body,
        }),
      close: (number, reason) =>
        gh(['issue', 'close', String(number), '--repo', repository, '--reason', reason]),
      // moveCard only warns when the job has no BOARD_TOKEN: the ticket is closed anyway.
      moveToDone: (_, url) =>
        moveCard(ghIo, { issueUrl: url, column: 'Done', args: { dryRun: false }, config }),
      log: console.log,
      warn: console.error,
    })
    if (failed.length) {
      console.error(`Failed on ${failed.map((n) => `#${n}`).join(', ')}.`)
      process.exit(1)
    }
  } catch (error) {
    console.error(error.stderr?.toString().trim() || error.message)
    process.exit(1)
  }
}
