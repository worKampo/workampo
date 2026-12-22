import { type CopiesEnv, sendPersonCopies } from './copies/send-copies/send-copies.logic'

export type { CopiesEnv }

// The one way into the copies of a person's data in their shards (ADR-0095 point 5, ADR-0096), for
// access and for company creation, after DB_GLOBAL has the change. Awaited in the request, since a
// request may have no execution context; a send that fails never fails it: it is reported without the
// message, which may hold personal data, and the daily reconcile writes the copy.
export async function sendPersonCopiesOrReport(env: CopiesEnv, userId: string) {
  try {
    await sendPersonCopies(env, userId)
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'copies.send_failed',
        kind: 'person',
        error: error instanceof Error ? error.name : 'unknown',
      }),
    )
  }
}
