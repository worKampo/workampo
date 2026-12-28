// What `pnpm go` asks of GitHub. The App does everything except opening the PR and asking for the
// external reviews, which are the machine account's (CodeRabbit ignores a bot).
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '../github/client.mjs'
import { isGoComment } from './go.diary.mjs'
import { noticeKey } from './notice/notice.mjs'

const TRUSTED = ['OWNER', 'MEMBER', 'COLLABORATOR']
const THREADS = `query ($owner: String!, $name: String!, $number: Int!, $after: String) {
  repository(owner: $owner, name: $name) { pullRequest(number: $number) {
    reviewThreads(first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { id isResolved comments(first: 1) { nodes { fullDatabaseId } } }
    }
  } }
}`
const RESOLVE = `mutation ($id: ID!) {
  resolveReviewThread(input: { threadId: $id }) { thread { isResolved } }
}`
const machineToken = () =>
  readFileSync(join(homedir(), '.workampo', 'agent-pr-token'), 'utf8').trim()

export function createGitHub({ repository, agentsApp }) {
  const { api, list, text, graphql } = createClient(repository)
  const app = `${agentsApp.name}[bot]`
  const asMachine = (path, body) => api(path, { method: 'POST', body, as: machineToken })

  const ticket = async (number) => {
    const issue = await api(`issues/${number}`)
    if (issue.pull_request) throw new Error(`#${number} es una PR, no un ticket.`)
    const blockers =
      issue.state === 'open' ? await list(`issues/${number}/dependencies/blocked_by`) : []
    return {
      number,
      title: issue.title,
      url: issue.html_url,
      state: issue.state,
      closedAt: issue.closed_at,
      body: issue.body ?? '',
      labels: issue.labels.map((label) => label.name),
      blockedBy: blockers.filter((b) => b.state === 'open').map((b) => b.number),
    }
  }
  return {
    /** The tickets of a request in their order, read again each time: a PRD can change halfway. */
    async tickets({ prd, tickets }) {
      const numbers = prd ? (await list(`issues/${prd}/sub_issues`)).map((s) => s.number) : tickets
      return Promise.all(numbers.map(ticket))
    },
    /** { number, title } of the PRD a ticket is from, or null: it is only shown. */
    prd: (number) =>
      api(`issues/${number}/parent`).then(
        (parent) => ({ number: parent.number, title: parent.title.replace(/^\[PRD\] */, '') }),
        () => null,
      ),
    /** Our comment on the ticket, and the others that count: on a public repo, only the team's. */
    async talk(number) {
      const comments = await list(`issues/${number}/comments`)
      const own = comments.find((c) => isGoComment(c, app))
      const isOurs = (c) => c.user?.login === app || TRUSTED.includes(c.author_association)
      // A notice only repeats, for the person, what our comment already says.
      const isNote = (c) => c !== own && !noticeKey(c, app) && isOurs(c)
      return { own, notes: comments.filter(isNote).map((c) => c.body) }
    },
    /** What the last notice to the person was of (notice.mjs), or undefined without any. */
    lastNotice: async (number) =>
      (await list(`issues/${number}/comments`))
        .map((c) => noticeKey(c, app))
        .filter(Boolean)
        .at(-1),
    async saveComment({ number, id, body }) {
      const path = id ? `issues/comments/${id}` : `issues/${number}/comments`
      return (await api(path, { method: id ? 'PATCH' : 'POST', body: { body } })).id
    },
    isClosed: async (number) => (await api(`issues/${number}`)).state === 'closed',
    close: (number) => api(`issues/${number}`, { method: 'PATCH', body: { state: 'closed' } }),
    pr: (number) => api(`pulls/${number}`),
    openPrOf: async (branch) =>
      (await list(`pulls?state=open&head=${repository.split('/')[0]}:${branch}`))[0],
    openPr: ({ title, body, branch }) =>
      asMachine('pulls', { title, body, head: branch, base: 'master' }),
    ask: (number, body) => asMachine(`issues/${number}/comments`, { body }),
    comments: (number) => list(`issues/${number}/comments`),
    reviews: (number) => list(`pulls/${number}/reviews`),
    reviewComments: (number) => list(`pulls/${number}/comments`),
    /** The comments on the code that the App has already answered. */
    answered: async (number) =>
      (await list(`pulls/${number}/comments`))
        .filter((c) => c.in_reply_to_id && c.user?.login === app)
        .map((c) => c.in_reply_to_id),
    reply: ({ pr, id, body }) =>
      api(`pulls/${pr}/comments/${id}/replies`, { method: 'POST', body: { body }, tries: 2 }),
    /** [{ id, isResolved, comment }]: `comment` is the one that starts the thread. */
    async threads(number) {
      const [owner, name] = repository.split('/')
      const all = []
      for (let after = null; ; ) {
        const data = await graphql(THREADS, { owner, name, number, after })
        const { nodes, pageInfo } = data.repository.pullRequest.reviewThreads
        for (const { id, isResolved, comments } of nodes)
          all.push({ id, isResolved, comment: Number(comments.nodes[0]?.fullDatabaseId) })
        if (!pageInfo.hasNextPage) return all
        after = pageInfo.endCursor
      }
    },
    resolveThread: (id) => graphql(RESOLVE, { id }),
    checks: (sha) => list(`commits/${sha}/check-runs`),
    annotations: (check) => list(`check-runs/${check}/annotations`),
    jobLog: (id) => text(`actions/jobs/${id}/logs`),
    // `sha`: GitHub refuses the merge when the head is not the commit whose checks were read.
    merge: ({ pr, ticket: number, sha }) =>
      api(`pulls/${pr.number}/merge`, {
        method: 'PUT',
        body: {
          merge_method: 'squash',
          sha,
          commit_title: `${pr.title} (#${pr.number})`,
          commit_message: `Refs: #${number}`,
        },
      }),
    /** The last deploys of master to staging, newest first. */
    deploys: async () =>
      (await api('actions/workflows/deploy.yml/runs?event=push&per_page=30')).workflow_runs,
    deployFailures: async (run) =>
      (await list(`actions/runs/${run}/jobs`)).filter((job) => job.conclusion === 'failure'),
    /** False when GitHub does not let the App run it again. */
    retryDeploy: (run) =>
      api(`actions/runs/${run}/rerun-failed-jobs`, { method: 'POST' }).then(
        () => true,
        (error) => {
          if (error.status === 403) return false
          throw error
        },
      ),
  }
}
