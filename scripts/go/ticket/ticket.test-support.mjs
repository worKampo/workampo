import { createConsole } from '../go.console.mjs'
import { noticeKey } from '../notice/notice.mjs'
import { doTicket } from './ticket.mjs'

const START = new Date(2026, 11, 26, 10, 2).getTime()
const REQUIRED = ['check', 'check-pr', 'e2e', 'CodeQL', 'Analyze (actions)']
// `red`: the one that fails; with 'left', e2e is still running.
export const checks = (red) =>
  REQUIRED.map((name) => ({
    ...{ id: 1, name, status: red === 'left' && name === 'e2e' ? 'in_progress' : 'completed' },
    conclusion: name === red ? 'failure' : 'success',
  }))
export const deploy = (conclusion, more) => ({ id: 7, status: 'completed', conclusion, ...more })
/**
 * What a reviewer says: its text, or { body, at, … }, `at` those minutes after 10:02. Until then it
 * is not on the PR.
 */
export function says(login, said) {
  const { at, ...more } = typeof said === 'string' ? { body: said } : said
  const comment = { user: { login: `${login}[bot]` }, path: 'a.ts', line: 1, ...more }
  if (at === undefined) return comment
  return { ...comment, created_at: new Date(START + at * 60_000).toISOString() }
}
export const plan = 'It is simple.\n- [x] 1. Done\n'

/** GitHub, the folder and the agent in memory. `agent` gives, by task, what each run does. */
export function world({
  agent = {},
  ci = [],
  deploys = [],
  comments,
  prErrors = [],
  repoErrors = [],
  ...more
} = {}) {
  const { own, onCode = [], startsAt = 0 } = more
  // Unless the test says otherwise a clean review is already there, and nothing waits for it.
  const clean = says('coderabbitai', 'Actionable comments posted: 0')
  const { reviews = comments ? [] : [clean] } = more
  let time = START + startsAt * 60_000
  const arrived = (all = []) => all.filter((c) => !c.created_at || new Date(c.created_at) <= time)
  const calls = []
  const store = new Map()
  let commits = own ? 1 : 0
  let saved = own
  // The plan of a ticket halfway is taken as it is.
  let steps = own ? null : []
  const files = {
    read: (name) => store.get(name) ?? '',
    write: (name, text) => store.set(name, text),
    remove: (name) => store.delete(name),
  }
  const folder = {
    ...{ files: () => files, head: () => `sha${commits}`, isClean: () => true },
    ...{ ahead: () => commits, mergeMaster: () => true, updateMain() {} },
    clean: (number) => calls.push(`clean ${number}`),
    ...{ commitNothing: () => commits++, prErrors: () => prErrors.shift() },
    repoErrors: async () => calls.push('check repo') && repoErrors.shift(),
    committedSteps: () => steps,
    ownCommit: (sha) => ['1b69b8e2'].find((own) => own === sha),
    push: () => calls.push('push') && `sha${commits}`,
    checkout: (branch) => calls.push(`branch ${branch}`),
    ...more.folder,
  }
  const opened = []
  // Those of an earlier run are still on the ticket.
  const notices = [...(more.notices ?? [])]
  const pr = { number: 50, title: 'feat: x', merged: false }
  // What GitHub is asked and is not here answers with nothing.
  const answers = {
    talk: async () => ({ own: saved && { id: 1, body: saved }, notes: [] }),
    saveComment: async ({ id, body }) => {
      const comment = { user: { login: 'app' }, body }
      if (!noticeKey(comment, 'app')) saved = body
      else calls.push('notice') && notices.push({ id, body })
    },
    lastNotice: async () => {
      const last = notices.at(-1)
      return last && noticeKey({ user: { login: 'app' }, ...last }, 'app')
    },
    prd: async () => ({ number: 11, title: 'Equipo' }),
    openPrOf: async () => undefined,
    pr: async () => pr,
    openPr: async (text) => opened.push(text) && calls.push('open PR') && pr,
    ask: async (_, text) => calls.push(text),
    comments: async () => arrived(comments),
    reviews: async () => arrived(reviews),
    reviewComments: async () => arrived(onCode),
    checks: async () => checks(ci.shift()),
    jobLog: async () => 'it broke',
    merge: async ({ sha }) => calls.push(`merge ${sha}`) && { sha: 'merged' },
    deploys: async () => [{ head_sha: 'merged', ...(deploys.shift() ?? deploy('success')) }],
    retryDeploy: async () => calls.push('retry deploy') > 0,
    close: async (number) => calls.push(`close ${number}`),
    reply: async ({ id, body }) => calls.push(`reply ${id} ${body}`),
    threads: async () => onCode.map(({ id }) => ({ id: `t${id}`, isResolved: false, comment: id })),
    resolveThread: async (id) => calls.push(`resolve ${id}`),
    ...more.github,
  }
  const gh = new Proxy(answers, { get: (all, name) => all[name] ?? (async () => []) })
  const usual = {
    build: () => {
      store.set('plan.md', plan)
      steps = [1]
      store.set('pr.md', 'feat: x\n\nIt does x.')
      store.set('try.md', '/team\n\nYa se puede aceptar.\n\n- Mira el equipo')
      commits++
    },
    review: () => store.set('review.md', 'Sin fallos.\n'),
    fix: () => commits++,
    title: () => {},
  }
  const prompts = []
  const runAgent = async (prompt) => {
    const isFix = /Fix what is really wrong/.test(prompt)
    const task =
      (/You review/.test(prompt) && 'review') ||
      (/title of a PR/.test(prompt) && 'title') ||
      (isFix ? 'fix' : 'build')
    calls.push(task)
    prompts.push(prompt)
    const step = agent[task]?.shift() ?? usual[task]
    return { isOk: true, ...step({ store, usual: usual[task] }) }
  }
  let shown = ''
  const now = () => new Date(time)
  // Only the waits of the program move the clock, not its watch over the agent.
  const sleep = async (ms) => {
    if (ms >= 60_000) time += ms
  }
  const out = { write: (text) => (shown += text) }
  const run = () =>
    doTicket({
      ...{ gh, folder, runAgent, decisions: [], now, sleep },
      person: { account: 'the-person', findings: 9, staging: 'https://stg.example' },
      ...{ view: createConsole({ out, now }), place: more.place },
      ticket: {
        ...{ number: 412, title: 'Aceptar una invitación', body: 'What.', url: 'https://x/412' },
        ...more.ticket,
      },
    })
  const did = (...names) => calls.filter((call) => names.some((name) => call.startsWith(name)))
  const told = { comment: () => saved, shown: () => shown }
  return { run, did, opened, store, notices, prompts, ...told }
}
