import { defineLimits } from '#domain/_shared/platform-setting/platform-setting'

const MIN = 1
const MAX = 10_000

// The core's limits (ADR-0109), with the first figures the person approved (#827).
// Pure: the web only hears from the API whether one is reached, so its bundle drops them.
export const coreLimits = /* @__PURE__ */ defineLimits('core', {
  // The members of a company and its open invitations that have not expired.
  'core.max-people': { start: 25, min: MIN, max: MAX, exceptions: ['company'] },
  // Every unit of the structure, off too, but the company itself.
  'core.max-places': { start: 200, min: MIN, max: MAX, exceptions: ['company'] },
  // The companies a person owns, but those being deleted.
  'core.max-owned': { start: 3, min: MIN, max: MAX, exceptions: ['person'] },
  // The views a person saves in each table.
  'core.max-views': { start: 20, min: MIN, max: MAX, exceptions: ['company', 'member'] },
})
