import { env } from 'cloudflare:workers'
import { UniqueViolationError } from '@workampo/server/db/unique-violation-error'
import { beforeEach, describe, expect, it } from 'vitest'
import { type SettingRow, settingChangeRepo } from './setting-change.d1.repo'

// Ticket #828: a setting and its entry of the history are written together, or neither.

const by = { userId: 'staff', requestId: 'request' }
const KEY = 'core.max-people'
const repo = settingChangeRepo(env)

const read = async (sql: string) => (await env.DB_GLOBAL.prepare(sql).all()).results
const settings = () => read('SELECT id, value, updated_by AS who FROM core_platform_setting')
const entries = () =>
  read(
    'SELECT action, target_type AS type, target_id AS target, reason, changes FROM core_audit_event_staff ORDER BY created_at',
  )

const general = { id: 'one', key: KEY, tenantId: null, userId: null }
const create = (target = general) =>
  repo.add(target, {
    step: { kind: 'changed', before: 25, after: 30 },
    value: 30,
    reason: 'Crecen',
    by,
    at: '2027-01-02T10:00:00.000Z',
  })
const row: SettingRow = { ...general, value: '30', updatedAt: '2027-01-02T10:00:00.000Z' }

beforeEach(async () => {
  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting'),
    env.DB_GLOBAL.prepare('DELETE FROM core_audit_event_staff'),
  ])
})

describe('a setting and its history', () => {
  it('the one for everyone is about the setting, with its reason', async () => {
    await create()

    expect(await settings()).toEqual([{ id: 'one', value: '30', who: 'staff' }])
    expect(await entries()).toEqual([
      {
        action: 'core.settings.changed',
        type: 'setting',
        target: KEY,
        reason: 'Crecen',
        changes: JSON.stringify([{ field: KEY, type: 'text', before: '25', after: '30' }]),
      },
    ])
  })

  it('a second one for the same leaves neither itself nor its entry', async () => {
    await create()

    await expect(create({ ...general, id: 'two' })).rejects.toThrow(UniqueViolationError)

    expect(await settings()).toHaveLength(1)
    expect(await entries()).toHaveLength(1)
  })

  it('what somebody else changed meanwhile is neither changed nor removed, with no entry', async () => {
    await create()
    const write = { reason: 'Tarde', by, at: '2027-01-02T11:00:00.000Z' }

    for (const stale of [
      { ...row, value: '20' },
      { ...row, updatedAt: '2027-01-02T09:00:00.000Z' },
    ]) {
      expect(
        await repo.change(stale, {
          ...write,
          step: { kind: 'changed', before: 20, after: null },
          value: null,
        }),
      ).toBe(false)
      expect(await repo.remove(stale, { ...write, step: { kind: 'removed', before: 20 } })).toBe(
        false,
      )
    }

    expect(await settings()).toEqual([{ id: 'one', value: '30', who: 'staff' }])
    expect(await entries()).toHaveLength(1)
  })

  it('no limit is changed and removed like any figure', async () => {
    await create()
    const at = '2027-01-02T11:00:00.000Z'
    const step = { kind: 'changed', before: 30, after: null } as const

    expect(await repo.change(row, { step, value: null, reason: 'Sin tope', by, at })).toBe(true)
    expect(await settings()).toMatchObject([{ value: null }])
    expect(
      await repo.remove(
        { ...row, value: null, updatedAt: at },
        { step: { kind: 'removed', before: null }, reason: 'Fin', by, at },
      ),
    ).toBe(true)

    expect(await settings()).toEqual([])
    expect(await entries()).toHaveLength(3)
  })
})
