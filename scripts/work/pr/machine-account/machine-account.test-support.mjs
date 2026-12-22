// Shared by the machine-account tests of `pnpm work pr` (ticket 500).
import { TOKEN } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { prFakeIo, prResponses, REPO, YAML } from '../pr.test-support.mjs'

export const MACHINE = 'github_pat_machine_secret'
export const LOGIN = 'workampo-bot'
export const URL_50 = 'https://github.com/worKampo/workampo/pull/50'
export const MODE = {
  ...CONFIG,
  github: { ...CONFIG.github, machineAccount: LOGIN },
  work: { ...CONFIG.work, noCustomers: true },
}
export const MODE_APP = { ...MODE, work: { ...MODE.work, appOpensPrs: true } }
export const FILES = {
  'modules/_core/docs/companies.md': 'Rule: invite @issue(#15)',
  'summary.md': 'Adds invitations.',
  '.coderabbit.yaml': YAML,
}
export const PLAN = 'PRD #12 · Ticket #15\n\nDesign.'
export const TASKS = '# Tasks\n\n| ID | Task |\n| --- | --- |\n| T1 | Do it |\n\nWaves: 1'
export const WITH = { numbers: [], title: 'feat: invite by email', bodyFile: 'summary.md' }
export const HEADER = 'github-authentication-token-expiration'

// What `gh api --include user` prints: the status line, the headers, a blank line, the body.
export const userResponse = ({ status = 'HTTP/2.0 200 OK', expires, header = HEADER } = {}) =>
  [
    status,
    'Content-Type: application/json; charset=utf-8',
    ...(expires ? [`${header}: ${expires}`] : []),
    'X-Oauth-Scopes: ',
    '',
    JSON.stringify({ login: LOGIN }),
  ].join('\r\n')

export function prIo({
  token = `${MACHINE}\n`,
  user = userResponse(),
  overrides = {},
  changed,
} = {}) {
  const files = token === null ? FILES : { ...FILES, '.workampo/agent-pr-token': token }
  return prFakeIo(
    {
      ...prResponses({ plan: PLAN, tasks: TASKS, changed }),
      [`gh api ${REPO}/issues/50/comments`]: '',
      [`gh api ${REPO}/pulls/50 --jq .user.login`]: `${LOGIN}\n`,
      'gh api --include user': user,
      ...overrides,
    },
    { env: { GH_TOKEN: TOKEN }, files },
  )
}

export const rows = (io) =>
  io.calls.map((call, i) => ({ call, text: call.join(' '), ...io.options[i] }))
export const withMachineToken = (io) => rows(io).filter((r) => r.env?.GH_TOKEN === MACHINE)
export const posted = (io) =>
  rows(io).filter((r) => r.text.startsWith('gh api --method POST') && r.text.includes('body='))
export const created = (io) => rows(io).filter((r) => r.text.startsWith('gh pr create'))
export const checked = (io) => rows(io).filter((r) => r.text.startsWith('gh api --include user'))
export const everything = (io) =>
  [...io.output, ...io.warnings, ...Object.values(io.writes), ...io.inputs].join('\n')
export const said = (io) => [...io.output, ...io.warnings].join('\n')
