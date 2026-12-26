import { isErrorReference } from '@workampo/protocol/api-errors'
import { type ErrorCode, isErrorCode } from '#domain/errors'

export type ApiErrorCode = ErrorCode | 'unknown'

// What hc's typed responses and a plain Response share.
type Answer = { ok: boolean; status: number; json(): Promise<unknown> }

// What is wrong with each part of what was sent, by its JSON pointer («/items/0/email»).
export type ApiFieldError = { pointer: string; code: ApiErrorCode }

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  readonly reference: string | undefined
  // The company a 403 `companies.no_access` names, for the page that tells the person.
  readonly company: string | undefined
  readonly errors: ApiFieldError[]

  constructor({
    code,
    status,
    reference,
    company,
    errors = [],
  }: {
    code: ApiErrorCode
    status: number
    reference?: string | undefined
    company?: string | undefined
    errors?: ApiFieldError[]
  }) {
    super(code)
    this.code = code
    this.status = status
    this.reference = reference
    this.company = company
    this.errors = errors
  }
}

// Every call goes through here: a failure becomes an ApiError with the domain code the API sent.
export async function send<T extends Answer>(call: () => Promise<T>): Promise<T> {
  const response = await call().catch(() => {
    throw new ApiError({ code: 'unknown', status: 0 })
  })
  if (response.ok) return response

  const body: unknown = await response.json().catch(() => null)
  const problem = typeof body === 'object' && body !== null ? body : {}
  const code = 'code' in problem ? problem.code : null
  const reference = 'reference' in problem ? problem.reference : null
  const company = 'company' in problem ? problem.company : null

  throw new ApiError({
    code: isErrorCode(code) ? code : 'unknown',
    status: response.status,
    // Only a server failure carries a reference the 500 page may show (ticket 93, R1).
    reference: response.status >= 500 && isErrorReference(reference) ? reference : undefined,
    company: code === 'companies.no_access' && typeof company === 'string' ? company : undefined,
    errors: 'errors' in problem ? fieldErrorsOf(problem.errors) : [],
  })
}

function fieldErrorsOf(errors: unknown): ApiFieldError[] {
  if (!Array.isArray(errors)) return []

  return errors.flatMap((error: unknown) => {
    if (typeof error !== 'object' || error === null || !('pointer' in error)) return []
    const code = 'code' in error ? error.code : null

    return typeof error.pointer === 'string'
      ? [{ pointer: error.pointer, code: isErrorCode(code) ? code : 'unknown' }]
      : []
  })
}
