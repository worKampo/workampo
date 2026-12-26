// GitHub closes an issue named after one of these words when the PR merges or the commit lands on
// master. A ticket closes when it works in staging, never at the merge (ADR-0108).
const CLOSING =
  /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\b\s*:?\s*(?:[\w.-]+\/[\w.-]+)?#(\d+)\b/gi

export function closingRefs(text) {
  return [...(text ?? '').matchAll(CLOSING)].map((match) => Number(match[1]))
}

/** The same text naming the issue without closing it. */
export const withoutClosing = (text) => text.replace(CLOSING, 'Refs #$1')
