// What is wrong with one value of the request: where it is in the body (a JSON pointer) and its stable code.
export type InvalidField = { pointer: string; code: string }

// A domain error with its stable code and HTTP status; each domain's errors.ts extends it
// with its own union of codes.
export class ProblemError<C extends string = string> extends Error {
  readonly code: C
  readonly status: number
  // Extra fields of the problem body, beside `code`: what the screen needs to word the refusal.
  readonly fields: Readonly<Record<string, string>> | undefined
  readonly errors: readonly InvalidField[] | undefined

  constructor(
    {
      code,
      status,
      fields,
      errors,
    }: {
      code: C
      status: number
      fields?: Readonly<Record<string, string>> | undefined
      errors?: readonly InvalidField[] | undefined
    },
    options?: ErrorOptions,
  ) {
    super(code, options)
    this.code = code
    this.status = status
    this.fields = fields
    this.errors = errors
  }
}

const REASON_PHRASES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Content',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
}

// RFC 9457 with the stable `code` the interface translates.
export function problemJson({
  code,
  status,
  reference,
  fields,
  errors,
}: {
  code: string
  status: number
  reference?: string
  fields?: Readonly<Record<string, string>> | undefined
  errors?: readonly InvalidField[] | undefined
}): Response {
  const title = REASON_PHRASES[status]

  return new Response(
    JSON.stringify({ ...fields, type: 'about:blank', title, status, code, reference, errors }),
    {
      status,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  )
}

export function toProblem(error: unknown): Response | null {
  return error instanceof ProblemError ? problemJson(error) : null
}
