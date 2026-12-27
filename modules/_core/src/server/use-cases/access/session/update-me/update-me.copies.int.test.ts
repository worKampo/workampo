import { env, exports } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../../access.test-support'
import { updateMe } from './update-me.logic'

// Ticket #412, E17 (ADR-0095 point 5): a new name reaches the member of each of my companies through the copy queue.
// Self-contained: access uses only the top-level files of companies.

async function personWithCompany() {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const response = await exports.default.fetch('https://app.test/api/companies', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({
      name: 'Northwind Logistics',
      slug: `northwind-${crypto.randomUUID().slice(0, 8)}`,
      defaultLanguage: 'es',
      userName: 'Ana',
    }),
  })
  expect(response.status).toBe(201)

  return (await (await me(token)).json<{ id: string }>()).id
}

function withQueue({ fail = false }: { fail?: boolean } = {}) {
  const sent: unknown[] = []
  const metrics = { backlogCount: 0, backlogBytes: 0 }
  const sendBatch: Queue['sendBatch'] = async (messages) => {
    if (fail) throw new Error('queue unavailable')
    for (const { body } of messages) sent.push(body)

    return { metadata: { metrics } }
  }
  const queue: Queue = {
    metrics: async () => metrics,
    send: async (body) => sendBatch([{ body }]),
    sendBatch,
  }

  return { bindings: { ...env, COPIES: queue }, sent }
}

describe('updateMe, the copies of my data', () => {
  it('@id:companies-412-17 a new name is sent to the shard of my companies, and a language is not', async () => {
    const userId = await personWithCompany()
    const queue = withQueue()

    await updateMe(queue.bindings, { userId, language: 'ca' })
    expect(queue.sent).toEqual([])
    await updateMe(queue.bindings, { userId, name: 'Ana Ruiz' })

    expect(queue.sent).toEqual([
      expect.objectContaining({ kind: 'person', userId, name: 'Ana Ruiz' }),
    ])
  })

  it('a name written after a later change still gets a newer date, so its copy is taken', async () => {
    const userId = await personWithCompany()
    const queue = withQueue()
    // Another request, with a later clock, wrote first.
    for (const [before, after] of [
      ['2999-01-01T00:00:00.000Z', '2999-01-01T00:00:00.001Z'],
      ['2999-01-01T00:00:59.999Z', '2999-01-01T00:01:00.000Z'],
    ]) {
      await env.DB_GLOBAL.prepare('UPDATE core_users SET updated_at = ? WHERE id = ?')
        .bind(before, userId)
        .run()

      await updateMe(queue.bindings, { userId, name: 'Ana Ruiz' })

      expect(queue.sent.at(-1)).toMatchObject({ name: 'Ana Ruiz', changedAt: after })
    }
  })

  it('@id:companies-412-17 a send that fails does not fail the change', async () => {
    const userId = await personWithCompany()

    const user = await updateMe(withQueue({ fail: true }).bindings, { userId, name: 'Ana Ruiz' })

    expect(user).toMatchObject({ id: userId, name: 'Ana Ruiz' })
  })
})
