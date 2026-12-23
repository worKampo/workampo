import { env } from 'cloudflare:workers'
import { newId } from '@workampo/server/crypto/uuid'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CompanyChangeArea } from '../window/window'
import { countChange } from './company-change'

// Ticket #75: the limit of changes of a company, one counter per area.

const limit = { perCompany: 2, windowSeconds: 600 }
const tooMany = { code: 'api.too_many_changes', status: 429 }

// The counters are per fixed window: Date is pinned in the middle of one, so no test falls on both sides of its end.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-23T10:05:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('countChange', () => {
  it('@id:companies-75-11 lets the changes up to the limit through and refuses the next, until the window ends', async () => {
    const change = { tenantId: newId(), area: 'units', limit } as const
    await countChange(env, change)
    await countChange(env, change)

    await expect(countChange(env, change)).rejects.toMatchObject(tooMany)

    vi.setSystemTime(new Date('2026-12-23T10:10:00.000Z'))
    await countChange(env, change)
  })

  it('@id:companies-75-11 counts each company and each area apart', async () => {
    const full = { tenantId: newId(), area: 'units', limit: { ...limit, perCompany: 1 } } as const
    await countChange(env, full)
    await expect(countChange(env, full)).rejects.toMatchObject(tooMany)

    await countChange(env, { ...full, tenantId: newId() })
    // The structure is the only area today.
    await countChange(env, { ...full, area: 'another' as CompanyChangeArea })
  })
})
