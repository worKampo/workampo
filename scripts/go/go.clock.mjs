// How long `pnpm go` has worked on a ticket: its waits count, and the hours it was stopped do not.
const FILE = 'worked'
const BEAT = 15_000

// A ticket halfway from before this was kept: until its comment was last written.
const fromBefore = ({ since }, savedAt) =>
  savedAt ? Math.max(0, new Date(savedAt) - new Date(since)) : 0

// A file that cannot be read is as one that is not there: the comment has its own.
function readWorked(files) {
  try {
    return Number(files.read(FILE)) || 0
  } catch {
    return 0
  }
}

/**
 * Goes on from what is kept: `state` goes in the ticket's comment, as of its last change, and the
 * file is written every few seconds, so closing the console at once loses no more than that.
 */
export function openClock({ state, files, now, savedAt }) {
  const inFile = readWorked(files)
  const before = Math.max(state.worked ?? fromBefore(state, savedAt), inFile)
  const startedAt = now()
  const worked = () => before + (now() - startedAt)
  const beat = () => {
    // The next one tries again: a file that is busy never stops the work.
    try {
      files.write(FILE, `${worked()}`)
    } catch {}
  }
  let timer
  return {
    worked,
    beat,
    /** For the comment, that is about to be written. */
    save() {
      state.worked = worked()
    },
    start() {
      timer = setInterval(beat, BEAT)
      timer.unref()
    },
    stop: () => clearInterval(timer),
  }
}
