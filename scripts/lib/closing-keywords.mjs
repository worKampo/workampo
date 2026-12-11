// GitHub closes an issue named after one of these words when the PR merges or the commit lands on
// master. Tickets close only through their observation window, ADR-0092, or (pre-launch mode,
// ADR-0092) the staging job's close after its smoke, never at the merge.
const CLOSING =
  /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\b\s*:?\s*(?:[\w.-]+\/[\w.-]+)?#(\d+)\b/gi

export function closingRefs(text) {
  return [...(text ?? '').matchAll(CLOSING)].map((match) => Number(match[1]))
}

export const CLOSING_HINT = 'GitHub would close it at the merge; write "ticket N" instead'
