import { ApiError } from '../../../_shared/api-error/api-error'

const ID = /^[\w-]+$/

// An id comes from the address, which anybody writes: with a slash or a `..` it would be another path of the API. One
// that cannot be an id is of nothing.
export function pathId(id: string): string {
  if (!ID.test(id)) throw new ApiError({ code: 'companies.not_found', status: 404 })

  return id
}
