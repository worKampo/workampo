import { exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import { markOf } from '../units.preview-mark.test-support'
import { shardUnits } from '../units.shard.test-support'
import type { Company } from '../units.test-support'

// Ticket #73: deactivating and reactivating units as a browser calls them, and which units the shard holds on.

// The three calls of the person with this session on the units of a company.
export function deactivateApi(token: string, slug: string) {
  const call = (method: string, { path, body }: { path: string; body?: unknown }) =>
    exports.default.fetch(`${ORIGIN}/api/t/${slug}/units${path}`, {
      method,
      headers: {
        'CF-Connecting-IP': newIp(),
        Cookie: `__Host-session=${token}`,
        // A POST with no body and no Content-Type is the form-like request the CSRF check asks an Origin of.
        Origin: ORIGIN,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
  const preview = (id: string) => call('GET', { path: `/${id}/deactivate-preview` })

  return {
    preview,
    // Confirms what its preview shows, as the dialog does (see `unitsApi().move`); `previewMark` sends a chosen one.
    deactivate: async (id: string, previewMark?: string) =>
      call('POST', {
        path: `/${id}/deactivate`,
        body: { previewMark: previewMark ?? (await markOf(preview(id))) },
      }),
    reactivate: (id: string) => call('POST', { path: `/${id}/reactivate` }),
  }
}

// Which units are on, by id, as the shard has them.
export async function activeUnits(company: Company) {
  return new Map((await shardUnits(company)).map((unit) => [unit.id, unit.is_active === 1]))
}

// The invariant of the tree: a unit that is on has every unit above it on.
export async function expectNoActiveUnderInactive(company: Company) {
  const units = await shardUnits(company)
  const state = new Map(units.map((unit) => [unit.id, unit.is_active === 1]))
  for (const unit of units) {
    if (!state.get(unit.id)) continue
    for (const id of unit.path.split('/').filter(Boolean)) expect(state.get(id)).toBe(true)
  }
}
