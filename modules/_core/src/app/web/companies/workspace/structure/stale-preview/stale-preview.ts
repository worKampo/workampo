import { ApiError } from '#app/use-cases/_shared/api-error/api-error'

// A move or a deactivation confirmed on a preview that no longer says what would happen: nothing changed, and the
// dialog shows the new preview to confirm again (note 586).
export const isStale = (error: unknown) =>
  error instanceof ApiError && error.code === 'companies.unit_preview_stale'
