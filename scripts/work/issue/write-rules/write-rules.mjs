import { localPaths } from '../../../docs/_shared/local-paths.mjs'
import { repoReaders } from '../../../docs/check-docs/check-docs.mjs'
import { CLOSING_HINT, closingRefs } from '../../../lib/closing-keywords/closing-keywords.mjs'
import { findNoEntra } from '../../../lib/no-entra/no-entra.mjs'

/** The problems of a text an agent is about to write to GitHub; empty when it may be written. */
export function writeProblems(text, files = repoReaders) {
  const local = localPaths({ path: 'github-text', text }, files).map(
    (p) => `line ${p.line}: ${p.message}`,
  )
  return [
    ...closingRefs(text).map((n) => `closes #${n} with a closing keyword: ${CLOSING_HINT}`),
    ...local,
    ...findNoEntra(text),
  ]
}
