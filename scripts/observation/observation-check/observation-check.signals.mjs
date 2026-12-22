// The window's signals (Sentry, UptimeRobot, /health), the verdict and the comment that states it.
import { windowOf } from '../_shared/deploys.mjs'
import { CLEAN_HEADING, marker } from '../_shared/tickets.mjs'

const MIN_UPTIME = 99.9
const UPTIMEROBOT_UP = 2

const notChecked = (variable) => ({ ok: false, text: `not checked: ${variable} is not set` })

// Only ids and links: Sentry titles can carry user data, and the issue is public.
export function sentrySignal(result, sha) {
  if (result.missing) return notChecked(result.missing)
  if (result.error) return { ok: false, text: `could not be read: ${result.error}` }
  if (!result.issues.length) return { ok: true, text: `no new issues first seen in ${sha} in prod` }
  const list = result.issues.map((i) => `${i.shortId} ${i.permalink}`).join(', ')
  return { ok: false, text: `${result.issues.length} new issue(s) first seen in ${sha}: ${list}` }
}

export function uptimeSignal(result, healthUrl) {
  if (result.missing) return notChecked(result.missing)
  if (result.error) return { ok: false, text: `could not be read: ${result.error}` }
  // UptimeRobot error objects can echo request fields (the API key among them): keep only a safe type.
  if (result.response.stat !== 'ok') {
    const type = String(result.response.error?.type ?? 'unknown').replace(/[^a-z_]/gi, '')
    return { ok: false, text: `could not be read (UptimeRobot error type: ${type || 'unknown'})` }
  }
  const target = healthUrl.replace(/\/+$/, '')
  const monitor = (result.response.monitors ?? []).find(
    (m) => (m.url ?? '').replace(/\/+$/, '') === target,
  )
  if (!monitor) return { ok: false, text: `no monitor for ${healthUrl}` }
  const uptime = Number(String(monitor.custom_uptime_ranges).split('-')[0])
  const ok = monitor.status === UPTIMEROBOT_UP && uptime >= MIN_UPTIME
  return { ok, text: `monitor status ${monitor.status} (2 is up), window uptime ${uptime}%` }
}

// descends(sha): the commit contains deploy.sha. A redeploy of an older SHA (a rollback) is a
// later deploy, but not a newer release.
export function healthSignal(result, { deploy, descends }) {
  if (result.error) return { ok: false, text: `could not be read: ${result.error}` }
  if (result.sha === deploy.sha) return { ok: true, text: `prod serves ${deploy.sha}` }
  if (deploy.newerShas.includes(result.sha) && descends(result.sha))
    return {
      ok: true,
      text: `prod already serves the newer ${result.sha}; window judged on Sentry and UptimeRobot only`,
    }
  return { ok: false, text: `prod serves ${result.sha}, not ${deploy.sha} nor a newer release` }
}

export function judge(signals) {
  return Object.values(signals).every((s) => s.ok)
}

export function buildComment(deploy, signals) {
  return verdictComment(deploy, { signals })
}

// The heading of a clean window on a ticket with more PRs to come (`pr:more`): not the clean
// heading, so the verdict never reads as a close to retry, not even once the label is gone.
const MORE_TO_COME_HEADING = '## Observation window: clean, more PRs to come'

// moreToCome only changes a clean window: one that needs the person says so as always.
export function verdictComment(deploy, { signals, moreToCome = false }) {
  const isClean = judge(signals)
  const leftOpen = isClean && moreToCome
  const ended = new Date(windowOf(deploy).end).toISOString()
  const heading = isClean ? CLEAN_HEADING : '## Observation window: needs the person'
  const closing = leftOpen
    ? 'The ticket stays open: more PRs to come (`pr:more`, or a PR of its branch still open).'
    : 'Closing the ticket if it is still open.'
  return [
    leftOpen ? MORE_TO_COME_HEADING : heading,
    '',
    `- Release: ${deploy.sha}`,
    `- Window: ${deploy.deployedAt} to ${ended}`,
    `- Sentry: ${signals.sentry.text}`,
    `- UptimeRobot: ${signals.uptime.text}`,
    `- /health: ${signals.health.text}`,
    '',
    isClean
      ? closing
      : 'Review the findings. A false alarm (a signal not read, an unrelated issue): close an open ticket with `pnpm work close <n>`. A real failure is a new bug ticket: follow ADR-0092 (revert or fix) and ADR-0039; this ticket is not reopened.',
    '',
    marker(deploy.sha),
  ].join('\n')
}
