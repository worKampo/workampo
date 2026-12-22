// `pnpm work review`: what is printed when CodeRabbit did not review, and who decides.

import { NO_AI_REVIEWER } from '../sourcery/lines.mjs'
import { MAX_FILES } from './_shared/limit.mjs'
import { limitUntil } from './_shared/notice.mjs'

const NOT_CLEAN = 'so this is not a clean round'
const GUIDE = '(docs/process/cycle.md)'

function filesLine({ count, over, limit = MAX_FILES }) {
  const stated =
    count === undefined
      ? `more than ${limit} files`
      : `${count} files, ${over} over the limit of ${limit}`

  return `CodeRabbit skipped this PR: too many files: ${stated}, ${NOT_CLEAN}. The limit never resets: split the PR into PRs of at most ${MAX_FILES} reviewable files ${GUIDE}.`
}

// What happened, in our own words (the unknown notice's line is quoted, cut and on one line).
function causeLine({ notice, until }) {
  switch (notice.cause) {
    case 'bot':
      return `CodeRabbit skipped this PR: it was opened by a bot, ${NOT_CLEAN}. A PR opened by a bot is never reviewed; the person opens it ${GUIDE}.`
    case 'files':
      return filesLine(notice)
    case 'limit':
      return `CodeRabbit reached its free review limit: the latest push is not reviewed, ${NOT_CLEAN}. ${
        until
          ? `CodeRabbit can be asked again after ${until}.`
          : 'CodeRabbit does not say when it can be asked again.'
      }`
    case 'manual':
      return 'CodeRabbit has not been asked to review: the person ticks the Trigger review box in the CodeRabbit comment (the normal state before the request, not a skip).'
    default:
      return `CodeRabbit did not review this PR${notice.quote ? `: "${notice.quote}"` : ''}, ${NOT_CLEAN}.`
  }
}

// The decision: too many files is always the person's (split the PR, or no AI reviewer); bot and
// an unknown notice are the person's on L or a size that cannot be read, and information on S and
// M. The limit has no line here: the report proposes the backup reviewer.
function decisionLine({ notice, size }) {
  if (notice.cause === 'manual' || notice.cause === 'limit') return null
  if (notice.cause === 'files') return NO_AI_REVIEWER
  if (['S', 'M'].includes(size))
    return `On this size:${size} ticket CodeRabbit's review is not needed: CI green, no open CodeQL alerts and a clean spec pass of the reviewer are enough ${GUIDE}.`

  return `Stop: the person decides: skip CodeRabbit on this PR, or wait.`
}

export function noticeLines(notice, size) {
  const until = limitUntil(notice)

  return [causeLine({ notice, until }), decisionLine({ notice, size })].filter(Boolean)
}
