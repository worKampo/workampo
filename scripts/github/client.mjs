// The one GitHub client of our scripts (`pnpm go`, `pnpm issue`): its REST API with the App's
// token. No token is ever in an argument or a log.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const APP_TOKEN = fileURLToPath(new URL('./app-token.mjs', import.meta.url))
const TOKEN_LIFE = 50 * 60_000

function newToken() {
  try {
    return execFileSync('node', [APP_TOKEN], { encoding: 'utf8', stdio: 'pipe' })
  } catch (error) {
    // With no key there is nothing to try again; anything else is the network.
    const status = /ENOENT/.test(error.stderr) ? 401 : undefined
    throw Object.assign(new Error('No hay token de la App.'), { status, isUnsent: !status })
  }
}

let cached = { token: '', at: 0 }
export function appToken() {
  if (Date.now() - cached.at > TOKEN_LIFE) cached = { token: newToken(), at: Date.now() }
  return cached.token
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function createClient(repository) {
  const send = async (path, { method = 'GET', body, as = appToken } = {}) => {
    const where = path.startsWith('/') ? path : `/repos/${repository}/${path}`
    const response = await fetch(`https://api.github.com${where}`, {
      method,
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${as()}` },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })
    if (response.ok) return response.text()
    const { message = '' } = await response.json().catch(() => ({}))
    throw Object.assign(new Error(`GitHub ${method} ${path}: ${response.status} ${message}`), {
      status: response.status,
    })
  }
  /** Tried again when the network or GitHub fails, unless it could be done twice. */
  const text = async (path, { tries = 12, ...options } = {}) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await send(path, options)
      } catch (error) {
        const isPassing = !error.status || error.status >= 500
        const isRefused =
          error.isUnsent || error.status === 429 || /rate limit/i.test(error.message)
        const isSafe = isPassing && ['GET', 'PATCH'].includes(options.method ?? 'GET')
        if (!(isSafe || isRefused) || attempt === tries) throw error
        await pause(Math.min(attempt, 6) * 10_000)
      }
    }
  }
  const api = async (path, options) => {
    const answer = await text(path, options)
    return answer ? JSON.parse(answer) : null
  }
  const list = async (path) => {
    const all = []
    for (let page = 1; ; page++) {
      const answer = await api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`)
      const items = Array.isArray(answer) ? answer : Object.values(answer).find(Array.isArray)
      all.push(...items)
      if (items.length < 100) return all
    }
  }
  /** For what the REST API does not have. Its failures come inside an answer that says 200. */
  const graphql = async (query, variables) => {
    const body = { query, variables }
    const { data, errors } = await api('/graphql', { method: 'POST', body, tries: 2 })
    if (errors?.length) throw new Error(`GitHub GraphQL: ${errors[0].message}`)
    return data
  }
  return { api, list, text, graphql }
}
