// Reads of the window's sources: Sentry and UptimeRobot, which never follow a redirect, and /health.
import { windowOf } from '../_shared/deploys.mjs'

const TIMEOUT_MS = 15_000

export async function fetchJson(url, init) {
  try {
    // redirect: 'error' by default keeps an API key from ever reaching another origin.
    const response = await fetch(url, {
      redirect: 'error',
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return { error: `HTTP ${response.status}` }
    return { body: await response.json() }
  } catch (error) {
    // The comment is public: name the failure, never echo a message that could carry request data.
    return { error: error.name === 'TimeoutError' ? 'timed out' : 'request failed' }
  }
}

// The deploy's own window, not one relative to when this runs: a late run must not lose its start.
export function sentryQuery(deploy) {
  const { start, end } = windowOf(deploy)
  return new URLSearchParams({
    query: `firstRelease:${deploy.sha}`,
    environment: 'prod',
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
  })
}

export function uptimeRange(deploy) {
  const { start, end } = windowOf(deploy)
  return `${Math.floor(start / 1000)}_${Math.floor(end / 1000)}`
}

export async function readSentry(env, { deploy, get = fetchJson }) {
  if (!env.SENTRY_READ_TOKEN) return { missing: 'SENTRY_READ_TOKEN' }
  if (!env.SENTRY_ORG) return { missing: 'SENTRY_ORG' }
  const query = sentryQuery(deploy)
  const issues = () =>
    get(
      `https://de.sentry.io/api/0/organizations/${encodeURIComponent(env.SENTRY_ORG)}/issues/?${query}`,
      { headers: { Authorization: `Bearer ${env.SENTRY_READ_TOKEN}` } },
    )
  const { body, error } = await issues()
  if (error !== 'HTTP 404') return error ? { error } : { issues: body }
  // Sentry 404s an environment that has never received an event. If the same query works
  // without it, prod has sent no event at all, so it has no new issue either.
  query.delete('environment')
  return (await issues()).error ? { error } : { issues: [] }
}

export async function readUptime(env, deploy) {
  if (!env.UPTIMEROBOT_READ_KEY) return { missing: 'UPTIMEROBOT_READ_KEY' }
  const { body, error } = await fetchJson('https://api.uptimerobot.com/v2/getMonitors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      api_key: env.UPTIMEROBOT_READ_KEY,
      format: 'json',
      custom_uptime_ranges: uptimeRange(deploy),
    }),
  })
  return error ? { error } : { response: body }
}

// No credentials go to /health, so it may redirect.
export async function readHealth(healthUrl) {
  const { body, error } = await fetchJson(healthUrl, { redirect: 'follow' })
  if (error) return { error }
  return typeof body?.sha === 'string' && body.sha.trim()
    ? { sha: body.sha }
    : { error: 'no sha in the body' }
}
