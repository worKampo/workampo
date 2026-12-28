import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { CompaniesError } from '../../errors'

// What giving and changing an access take, be it a person's or an invitation's.

const refuseInvalid = (result: { success: boolean }) => {
  if (!result.success) throw new CompaniesError('companies.invalid_request')
}

// One access per unit, so the same request again gives nothing twice: the key is asked for as in every creation, and
// nothing is kept by it.
export const idempotencyKeyHeader = zValidator(
  'header',
  z.object({ 'idempotency-key': z.uuid() }),
  refuseInvalid,
)

export const giveAccessBody = zValidator(
  'json',
  z.object({ unitId: z.string().min(1), roleKey: z.string().min(1) }),
  refuseInvalid,
)

export const changeAccessBody = zValidator(
  'json',
  z.object({ roleKey: z.string().min(1) }),
  refuseInvalid,
)
