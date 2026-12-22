import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { slugProblem } from '#domain/_shared/slug/slug'
import { slugExists } from '../../_repo/company-creation.d1.repo'
import { CompaniesError } from '../../errors'

export async function checkSlug(env: GlobalDbEnv, slug: string) {
  const problem = slugProblem(slug)
  if (problem) throw new CompaniesError(`companies.${problem}_slug`)

  return { available: !(await slugExists(env, slug)) }
}
