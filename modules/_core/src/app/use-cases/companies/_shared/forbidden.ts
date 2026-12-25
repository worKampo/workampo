import { ApiError } from '../../_shared/api-error/api-error'

export const isForbidden = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 403
