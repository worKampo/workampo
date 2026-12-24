import {
  inMain,
  joined,
  slashes,
  TICKET_DIR,
  ticketFolderFiles,
  workspaceGit,
} from '../_shared/work-test-support.mjs'
import { BOARD_API, fakeIo, IDENTITY, TOKEN } from '../test-support/fake-io.mjs'
import { COMMENTS, CONFIG, commentsOf, ISSUE_15 } from '../test-support/fixtures.mjs'

export const MASTER_SHA = 'f00dfeed00000000000000000000000000000000'
export const TICKET = slashes(TICKET_DIR)
// What start changes, with `-C <main folder>` dropped (inMain): `-C <ticket folder>` stays visible.
const EFFECT =
  /^(git (-C \S+ )?(switch|checkout|fetch|add|commit|push|branch --no-track|worktree (add|prune))|gh (issue develop|project item-)|pnpm (-C \S+ |--dir \S+ )?install)/
export const effects = (io) => inMain(io).filter((c) => EFFECT.test(c))
// A switch or checkout in the main folder (or the current one): start must never do it.
export const switchesMain = (io) => inMain(io).filter((c) => /^git (switch|checkout)( |$)/.test(c))
export const installAt = (io) =>
  joined(io).findIndex((c) =>
    /^pnpm (-C \S+ |--dir \S+ )?install --config\.confirm-modules-purge=false$/.test(c),
  )
export const said = (io) => [...io.output, ...io.warnings].join('\n')
export const refinementComment = (date) => ({
  id: 901,
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: `## Refinement (${date.slice(0, 10)})\n\n**Resultado:** Ready`,
  created_at: date,
  updated_at: date,
})
export const RECENT_REFINEMENT = refinementComment('2026-11-10T09:00:00Z')

// Ticket 392: the reads of the order check, served as the jq filters of the Notes would print them.
const R = CONFIG.github.repository
export const sub = (number, state = 'open') => ({ number, id: 1000 + number, state })
// Note 631: a sub-issue the product session does.
export const productSub = (number, state) => ({ ...sub(number, state), labels: ['owner:product'] })
export const prd = (number, milestone = 'MVP') => ({
  number,
  title: `[PRD] Number ${number}`,
  milestone: { title: milestone },
})
export const ORDER_PRDS = [prd(12), prd(384), prd(390, 'Post-MVP')]
/**
 * blockedBy: { <issue>: [open blocker numbers] } (an Error value makes that read fail);
 * subIssues: { <prd>: [sub(n, state), ...] } in order; openPrds: the open `type:prd` issues the paginated issues read prints, one per line;
 * milestones: { <prd>: title } over the ones of openPrds. By default #15 is the first sub-issue of PRD #12.
 */
export function orderResponses({
  blockedBy = {},
  subIssues = { 12: [sub(15)] },
  openPrds = ORDER_PRDS,
  milestones = {},
  openPrs = [],
} = {}) {
  const titles = {
    ...Object.fromEntries(openPrds.map((p) => [p.number, p.milestone?.title ?? ''])),
    ...milestones,
  }
  const paginated = ([, , path]) => {
    const [, number, what] =
      path.match(/issues\/(\d+)\/(dependencies\/blocked_by|sub_issues)$/) ?? []
    if (what === 'sub_issues')
      return (subIssues[number] ?? []).map((s) => JSON.stringify(s)).join('\n')
    const value = blockedBy[number] ?? []
    if (value instanceof Error) return value
    return value.map((n) => `${n}\n`).join('')
  }
  return {
    [`gh api --paginate repos/${R}/issues/`]: paginated,
    ...Object.fromEntries(
      Object.entries(titles).map(([number, title]) => [
        `gh api repos/${R}/issues/${number} --jq .milestone.title`,
        `${title}\n`,
      ]),
    ),
    [`gh api --paginate repos/${R}/issues?`]: openPrds.map((p) => JSON.stringify(p)).join('\n'),
    // The open PRs of tickets waiting for review, as openPrsArgs prints them.
    [`gh api repos/${R}/pulls?state=open`]: openPrs
      .map((n) => JSON.stringify({ number: 900 + n, url: '', ref: `feature/${n}-x`, repo: R }))
      .join('\n'),
  }
}

/**
 * ticket: the `ticket` folder, null when missing, else { branch, dirty }. mainBranch: the main folder's branch.
 */
export function startIo(overrides = {}, { ticket = null, mainBranch = 'master', ...options } = {}) {
  return fakeIo(
    {
      ...IDENTITY,
      ...BOARD_API,
      ...workspaceGit({ mainBranch, ticket }),
      'gh issue view 15': ISSUE_15,
      'gh api repos/worKampo/workampo/issues/15/parent': new Error('HTTP 404'),
      'git for-each-ref': '',
      'git branch --show-current': 'master\n',
      'git status --porcelain': '',
      'gh issue develop': '',
      'gh issue comment': '',
      'git ls-remote': '',
      'git fetch': '',
      'git rev-parse origin/master': `${MASTER_SHA}
`,
      'git switch': '',
      'git cat-file': new Error('missing'),
      'git add': '',
      'git commit': '',
      'git push': '',
      // A recent refinement and no later master commit, so the refinement-age check passes.
      [COMMENTS]: commentsOf([{ number: 15, comments: [RECENT_REFINEMENT] }]),
      'git log': '',
      ...orderResponses(),
      ...overrides,
    },
    {
      env: { GH_TOKEN: TOKEN },
      ...options,
      files: { ...(ticket ? ticketFolderFiles() : {}), ...options.files },
    },
  )
}
