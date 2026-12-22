import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { recordingQueue, SHARD } from '../../copies/_shared/copies.test-support'
import {
  addMember,
  createCompany,
  personWithCompanies,
  userRow,
} from '../../copies/_shared/copy-rows.test-support'
import { newSession } from './create-company.test-support'

// Ticket #455, E11 (ADR-0095 point 5): creating a company writes my name when I give it, and then sends
// the copies of my data, one message per shard of my companies (the new company's own copy is already
// current, so its message changes nothing there).

describe('creating a company, the copies of my data', () => {
  it('@id:companies-455-5 giving my name leaves one message for the shard of my companies, with the name and its date; not giving it sends none', async () => {
    const owner = await personWithCompanies(1)
    const ana = await newSession()
    await addMember(owner.companies[0]?.id ?? '', ana.userId)
    const recorder = recordingQueue()
    const bindings = { ...env, COPIES: recorder.queue }

    await createCompany(ana.token, { body: { userName: 'Ana Ruiz' }, bindings })
    const user = await userRow(ana.userId)

    expect(user?.name).toBe('Ana Ruiz')
    expect(recorder.sent).toEqual([
      expect.objectContaining({
        kind: 'person',
        shardId: SHARD,
        userId: ana.userId,
        name: 'Ana Ruiz',
        changedAt: user?.updated_at,
      }),
    ])

    // My name is written already: a company created without giving it changes nothing of mine.
    await createCompany(ana.token, { body: { userName: undefined }, bindings })
    expect(recorder.sent).toHaveLength(1)

    // Giving a name when mine is written already changes nothing of mine either.
    await createCompany(ana.token, { body: { userName: 'Otra' }, bindings })
    expect(recorder.sent).toHaveLength(1)
    expect((await userRow(ana.userId))?.name).toBe('Ana Ruiz')
  })

  it("@id:companies-455-5 the name's date never goes back past a later change of mine, and its message carries that date", async () => {
    const ana = await newSession()
    const later = '2999-01-01T00:00:00.000Z'
    await env.DB_GLOBAL.prepare('UPDATE core_users SET updated_at = ? WHERE id = ?')
      .bind(later, ana.userId)
      .run()
    const recorder = recordingQueue()

    await createCompany(ana.token, {
      body: { userName: 'Ana Ruiz' },
      bindings: { ...env, COPIES: recorder.queue },
    })

    expect(await userRow(ana.userId)).toMatchObject({ name: 'Ana Ruiz', updated_at: later })
    expect(recorder.sent).toEqual([expect.objectContaining({ name: 'Ana Ruiz', changedAt: later })])
  })
})
