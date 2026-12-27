import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { CompaniesError } from '../../errors'

const MAX_LENGTH = 1024

// The token goes in the body, never in the address, which logs keep. Any text is taken: one that is no token is a link
// that does not work, not a bad request.
export const linkBody = zValidator(
  'json',
  z.strictObject({ token: z.string().max(MAX_LENGTH) }),
  (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  },
)
