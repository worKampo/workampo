import { describe, expect, it } from 'vitest'
import { ProblemError, problemJson, toProblem } from './problem-json'

describe('problemJson', () => {
  it('answers application/problem+json with the status and stable code', async () => {
    const response = problemJson({ code: 'access.too_many_attempts', status: 429 })

    expect(response.status).toBe(429)
    expect(response.headers.get('Content-Type')).toBe('application/problem+json')
    expect(await response.json()).toEqual({
      type: 'about:blank',
      title: 'Too Many Requests',
      status: 429,
      code: 'access.too_many_attempts',
    })
  })
})

describe('problemJson with a plain string code', () => {
  it('carries any code and the reference', async () => {
    const response = problemJson({ code: 'other.thing', status: 500, reference: 'ref-1' })

    expect(await response.json()).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      code: 'other.thing',
      reference: 'ref-1',
    })
  })
})

describe('toProblem', () => {
  it('says what is wrong with each value of the request', async () => {
    const errors = [{ pointer: '/items/1/email', code: 'access.invalid_code' }]

    const problem = toProblem(
      new ProblemError({ code: 'access.invalid_code', status: 400, errors }),
    )

    expect(await problem?.json()).toMatchObject({ code: 'access.invalid_code', errors })
  })

  it('translates a domain error', () => {
    const error = new ProblemError({ code: 'access.invalid_code', status: 400 })

    const problem = toProblem(error)

    expect(problem?.status).toBe(400)
  })

  it('leaves any other error to the generic handler', () => {
    expect(toProblem(new Error('boom'))).toBeNull()
    expect(toProblem(Object.assign(new Error('x'), { code: 'access.invalid_code' }))).toBeNull()
    expect(toProblem('not an error')).toBeNull()
  })
})

describe('problemJson title', () => {
  it('carries the HTTP reason phrase as title', async () => {
    const cases = [
      [400, 'Bad Request'],
      [404, 'Not Found'],
      [413, 'Payload Too Large'],
      [429, 'Too Many Requests'],
    ] as const

    for (const [status, title] of cases) {
      const response = problemJson({ code: 'access.too_many_attempts', status })

      expect(await response.json()).toMatchObject({ title })
    }
  })
})
