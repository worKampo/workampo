// `pnpm work review`: who the reviewers are and how their items are read from GitHub.
export const CODERABBIT = { login: 'coderabbitai[bot]', type: 'Bot', name: 'CodeRabbit' }
export const CODEQL = { login: 'github-advanced-security[bot]', type: 'Bot', name: 'CodeQL' }
export const SOURCERY = { login: 'sourcery-ai[bot]', type: 'Bot', name: 'Sourcery' }
export const FINISHED = /Review (finished|skipped)|No actionable comments/i
export const LIMITED = /Review limit reached|Rate limit exceeded|Review rate limited/i

export function isCodeRabbit(item) {
  return isAuthor(item, CODERABBIT)
}

export function isSourcery(item) {
  return isAuthor(item, SOURCERY)
}

export function isAuthor(item, { login, type }) {
  return item.user?.login === login && item.user?.type === type
}

export function ghList(io, { path, jq = '.[]' }) {
  return io
    .run('gh', ['api', path, '--paginate', '--jq', jq])
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}
