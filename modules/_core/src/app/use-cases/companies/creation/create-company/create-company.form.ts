import { LANGUAGES } from '@workampo/i18n'
import { makeCreateCompanySchema } from '#domain/companies/creation/create-company/create-company'

// The form validates with the same schema as the API.
export const createCompanyFormSchema = makeCreateCompanySchema(LANGUAGES)
