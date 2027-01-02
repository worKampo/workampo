import { z } from 'zod'
import { emailSchema } from '../email/email'

// How long the provider takes a code for good: the screen of the code says it too.
export const CODE_TTL_MINUTES = 10

const signInCodeSchema = z.string().regex(/^[0-9]{6}$/)

export const startCodeSignInSchema = z.object({ email: emailSchema })

export const verifyCodeSchema = z.object({ email: emailSchema, code: signInCodeSchema })
