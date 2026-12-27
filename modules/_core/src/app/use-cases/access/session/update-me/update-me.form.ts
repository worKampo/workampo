import { z } from 'zod'
import { nameSchema } from '#domain/_shared/name-schema/name-schema'

// The form validates the name with the same schema as the API.
export const updateNameFormSchema = z.object({ name: nameSchema })
