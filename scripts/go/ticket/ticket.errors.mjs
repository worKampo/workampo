// What stops a ticket, and how to read a failure.
/** The ticket cannot go on. */
export class Stop extends Error {}
/** Nor can the ones after it. */
export const queueStop = (why) => Object.assign(new Stop(why), { isQueue: true })

const NO_NETWORK =
  /unable to access|could not resolve|timed out|timeout|connection|early eof|RPC failed|token|fetch failed/i

/** GitHub does not answer, which passes by itself. A refused push is not that. */
export function isNetwork(error) {
  // The message of a command repeats its arguments: only what it answered counts.
  const text = String(error.stderr ?? error.message)
  return error.status >= 500 || (NO_NETWORK.test(text) && !/\[(remote )?rejected\]/.test(text))
}
