// Repeats a command that talks to Cloudflare or Sentry when the network or the service failed, and
// only then: an SQL, configuration or permission error fails at once.
import { stripVTControlCharacters } from 'node:util'

export const ATTEMPTS = 3
// Before the second and the third attempt.
const WAITS_S = [10, 30]

const FAILURES = [
  // deploy.status.mjs, for Wrangler, and sentry-cli.
  /(?<=The Cloudflare API answered )HTTP 5\d\d\b/,
  /\bhttp status: 5\d\d\b/i,
  // Node and undici, as Wrangler shows them.
  /fetch failed|A fetch request failed|other side closed|socket hang up|network socket disconnected/i,
  /\b(?:ECONNRESET|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|EPIPE)\b/,
  /\bUND_ERR_(?:SOCKET|CONNECT_TIMEOUT|HEADERS_TIMEOUT|BODY_TIMEOUT)\b/,
  /(?:Connect|Headers|Body) Timeout Error|aborted due to timeout/i,
  /Unable to resolve Cloudflare's API hostname|request to Cloudflare's API timed out/i,
  /Network connection lost|storage operation exceeded timeout/i,
  // curl, as sentry-cli shows it: "1: [28] Timeout was reached".
  /(?<=^\s*(?:\d+: )?)\[(?:5|6|7|16|18|28|35|52|55|56|92)\] [\w /]+/m,
]

/** What was cut, in the words of the error, or null when it is a real error. */
export function networkFailure(written) {
  const text = stripVTControlCharacters(written)
  if (/SQLITE_/.test(text)) return null
  for (const pattern of FAILURES) {
    const match = text.match(pattern)
    if (match) return match[0].trim()
  }
  return null
}

/** `attempt` returns, or throws an error whose `written` is what the command wrote. */
export function withRetries({ what, attempt }, { log, sleep }) {
  for (let n = 1; ; n++) {
    try {
      return attempt()
    } catch (error) {
      const failure = networkFailure(error.written ?? '')
      if (!failure) throw error
      const cut = `${what}: network or service failure (${failure})`
      if (n === ATTEMPTS) {
        log(`${cut} in attempt ${n} of ${ATTEMPTS}: no more attempts.`)
        throw error
      }
      const wait = WAITS_S[n - 1]
      log(`${cut}. Attempt ${n + 1} of ${ATTEMPTS} in ${wait} s.`)
      sleep(wait * 1000)
    }
  }
}

/** Blocks: the deploy runs one command after another. */
export const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
