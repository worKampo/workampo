import { ApiError } from '../api-error/api-error'

// How many times a change goes again by itself when others keep changing the rest of its row.
const ATTEMPTS = 4

// One datum being changed: how it reads in its row, as the person sees it, what it held when the edit began and what
// they put. Without `from`, whatever it holds now is where the edit began.
export type Edited<Row> = {
  shown: (row: Row) => string
  from: string | null
  mine: string
}

// Someone else put `theirs` in the datum while it was being edited: nothing was saved.
export class EditConflict extends Error {
  readonly theirs: string

  constructor(theirs: string) {
    super('edit_conflict')
    this.theirs = theirs
  }
}

export const isStaleVersion = (error: unknown) =>
  error instanceof ApiError && error.code.endsWith('.stale_version')

// The one way to send a change of a row several people edit: with the version the app holds of it. When the API says
// the row has changed since, it is read again and, if the datum is still as the person found it, sent again with no
// more ado; if someone else changed it, `EditConflict`. What is already read and not as they found it is not even sent.
// `row` and `refresh` are the cache of the screen; with no row there, the API decides as it does without a version.
export async function saveOnVersion<Row extends { version?: number }, Answer>({
  row,
  refresh,
  edited,
  send,
}: {
  row: () => Row | undefined
  refresh: () => Promise<unknown>
  edited?: Edited<Row> | undefined
  send: (version: number | undefined) => Promise<Answer>
}): Promise<Answer> {
  for (let attempt = 1; ; attempt++) {
    const now = row()
    if (now && edited && edited.from !== null) {
      const held = edited.shown(now)
      if (held !== edited.from && held !== edited.mine) throw new EditConflict(held)
    }
    try {
      return await send(now?.version)
    } catch (error) {
      if (attempt === ATTEMPTS || !isStaleVersion(error)) throw error
      await refresh()
    }
  }
}
