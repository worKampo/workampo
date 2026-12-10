import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { slugProblem } from '#domain/_shared/slug'
import { companyRepo } from '../../_repo/company.d1.repo'
import { CompaniesError } from '../../errors'

export async function checkSlug(env: GlobalDbEnv, slug: string) {
  const problem = slugProblem(slug)
  if (problem) throw new CompaniesError(`companies.${problem}_slug`)

  return { available: !(await companyRepo(env).slugExists(slug)) }
}
