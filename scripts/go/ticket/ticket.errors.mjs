// What stops a ticket, and how to read a failure.
/** The ticket cannot go on. */
export class Stop extends Error {}
/** Nor can the ones after it. */
export const queueStop = (why) => Object.assign(new Stop(why), { isQueue: true })

const NO_NETWORK =
  /unable to access|could not resolve|timed out|timeout|connection|early eof|RPC failed|token|fetch failed/i

/** GitHub does not answer, which passes by itself. A refused push is not that. */
export function isNetwork(error) {
  // Its words are ours or the agent's, which may well say «token».
  if (error instanceof Stop) return false
  // The answer of GitHub's API; the status of a command is only how it ended.
  if (error.stderr === undefined && error.status) return error.status >= 500
  // The message of a command repeats its arguments: only what it answered counts.
  const text = String(error.stderr ?? error.message)
  return NO_NETWORK.test(text) && !/\[(remote )?rejected\]/.test(text)
}

/** What failed, without the whole text of Git, which stays in the ticket's error.log. */
export function shortError(error) {
  if (isNetwork(error)) return 'GitHub no responde.'
  const [, command] = error.message.match(/^Command failed: git (\S+)/) ?? []
  return command ? `Git falla en «${command}»: el detalle, en error.log.` : error.message
}

/**
 * The same, for what is public: the text of an unforeseen failure may name a folder, and with it a
 * person, so it stays in the console and in error.log.
 */
export function publicError(error) {
  const short = shortError(error)
  if (error instanceof Stop || short !== error.message) return short
  return 'Un fallo inesperado: el detalle, en la consola y en error.log.'
}

/** Says what fails, unless it is the last it said. `solved` is said when it works again. */
export function tellTrouble(job, { text, solved }) {
  if (job.trouble?.text === text) return
  job.trouble = { text, solved }
  job.view.entry(`! ${text}`)
}

export function tellSolved(job) {
  const { solved } = job.trouble ?? {}
  job.trouble = null
  if (solved) job.view.entry(`✓ ${solved}`)
}
