import { describe, expect, it } from 'vitest'
import { attemptResult } from './attempt'

const ASKED = '2026-12-09T10:00:00.000Z'
const after = (minutes: number) => new Date(Date.parse(ASKED) + minutes * 60 * 1000)

describe('attemptResult', () => {
  it('@id:access-849-1 a code nobody used is pending for 10 minutes, and then expired', () => {
    const attempt = { status: 'pending', createdAt: ASKED } as const

    expect(attemptResult(attempt, after(9))).toBe('pending')
    expect(attemptResult(attempt, after(10))).toBe('expired')
  })

  it('@id:access-849-2 what failed or entered stays so', () => {
    expect(attemptResult({ status: 'failed', createdAt: ASKED }, after(60))).toBe('failed')
    expect(attemptResult({ status: 'entered', createdAt: ASKED }, after(60))).toBe('entered')
  })
})
