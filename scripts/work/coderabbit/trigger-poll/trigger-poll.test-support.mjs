// Shared by the tests of the review request in `review` (ticket 500).
import { review } from '../../review/review.mjs'
import {
  CODERABBIT,
  CONFIG,
  fakeIo,
  lines,
  NOW,
  prResponses,
  REPO,
} from '../../review/review.test-support.mjs'

export const BOX = 900
export const BOX_ID = 'e9bb8d72-00e8-4f67-9cb2-caf3b22574fe'
export const MACHINE = 'github_pat_machine_secret'
export const LOGIN = 'workampo-agent'
export const REVIEW = '@coderabbitai review'
export const boxBody = (isTicked = false) =>
  [
    'Walkthrough of the changes.',
    '',
    '<!-- This is an auto-generated comment: skip review by coderabbit.ai -->',
    '',
    '> [!IMPORTANT]',
    `> - [${isTicked ? 'x' : ' '}] <!-- {"checkboxId":"${BOX_ID}"} --> Trigger review`,
    '> ',
    '> This repository does not receive automatic reviews because it has fewer than 10 stars.',
    '>',
    '> - [ ] <!-- {"checkboxId":"other"} --> Another option',
    '',
    '<!-- end of auto-generated comment: skip review by coderabbit.ai -->',
  ].join('\n')
export const boxComment = ({
  isTicked = false,
  at = '2026-12-14T11:00:00Z',
  user = CODERABBIT,
} = {}) => ({
  id: BOX,
  node_id: `IC_box${BOX}`,
  user,
  created_at: at,
  updated_at: at,
  body: boxBody(isTicked),
})
// GraphQL gives a bot's login without "[bot]".
export const edit = (login, at) => ({
  editedAt: at,
  editor: { login, __typename: login === 'workampo-dev' ? 'User' : 'Bot' },
})
export const USER = `HTTP/2.0 200 OK\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ login: LOGIN })}`

// Responses of a PR with the box: `others` are the other issue comments (after the box), `edits` the
// box comment's history, newest first; a `history` Error makes it unreadable, a `post` Error makes
// the machine account's comment refused, `author` is who opened the PR. A comment the machine
// account posts is on the PR at once, as a request at the fake clock.
export function boxResponses({
  others = [],
  edits = [],
  isTicked = false,
  box = true,
  history,
  post,
  author = LOGIN,
  ...rest
} = {}) {
  const posted = []
  return {
    ...prResponses({ checks: [{ name: 'CodeRabbit', status: 'completed' }], ...rest }),
    [`gh api ${REPO}/pulls/7/reviews`]: lines(rest.reviews ?? []),
    [`gh api ${REPO}/issues/7/comments`]: () =>
      lines([...(box ? [boxComment({ isTicked })] : []), ...others, ...posted]),
    [`gh api ${REPO}/issues/comments/${BOX}`]: (args) =>
      args.includes('--jq') ? boxBody(isTicked) : JSON.stringify(boxComment({ isTicked })),
    'gh api graphql': () =>
      history ?? JSON.stringify({ data: { node: { userContentEdits: { nodes: edits } } } }),
    'gh api --include user': USER,
    [`gh api ${REPO}/pulls/7 --jq .user.login`]: `${author}\n`,
    [`gh api --method POST ${REPO}/issues/7/comments`]: () => {
      if (post instanceof Error) return post
      posted.push({ id: 90, user: { login: LOGIN, type: 'User' }, created_at: NOW, body: REVIEW })
      return '{}'
    },
    [`gh api ${REPO}/issues/7/events`]: lines(rest.events ?? []),
    'gh pr comment': '',
  }
}

export const pairs = (io) =>
  io.calls.map((call) => ({ call, text: call.join(' '), ...call.options }))
export const patches = (io) => pairs(io).filter((p) => p.text.includes('--method PATCH'))
// The machine account's "@coderabbitai review": an API post whose body is exactly the request.
export const requestPosts = (io) =>
  pairs(io).filter((p) => p.text.includes('--method POST') && p.call.includes(`body=${REVIEW}`))
export const checks = (io) => pairs(io).filter((p) => p.text.startsWith('gh api --include'))
export const withMachineToken = (io) => pairs(io).filter((p) => p.env?.GH_TOKEN === MACHINE)

export const ON = {
  ...CONFIG,
  github: { ...CONFIG.github, machineAccount: LOGIN },
  work: { noCustomers: true },
}
export const AT = (minutesAgo) =>
  new Date(Date.parse('2026-12-14T12:00:00Z') - minutesAgo * 60_000)
    .toISOString()
    .replace('.000Z', 'Z')
export const APP = 'workampo-agents'
export const PERSON = 'workampo-dev'

// The token file is the machine account's: `touched` lists every path of it the run looked at; any
// other file is absent.
export const isTokenFile = (path) => path.replaceAll('\\', '/').endsWith('.workampo/agent-pr-token')
export function withTokenFile(io, { token = `${MACHINE}\n` } = {}) {
  const touched = []
  io.exists = (path) => {
    if (isTokenFile(path)) touched.push(path)
    return isTokenFile(path)
  }
  io.readFile = (path) => {
    if (!isTokenFile(path)) throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' })
    touched.push(path)
    return token
  }
  return touched
}

export async function run({ config = ON, args = { numbers: [7] }, token, ...setup } = {}) {
  const io = fakeIo(boxResponses(setup))
  const touched = withTokenFile(io, { token })
  let error
  try {
    await review(io, { args, config })
  } catch (caught) {
    error = caught
  }
  return { io, error, touched, report: io.output.join('\n') }
}
