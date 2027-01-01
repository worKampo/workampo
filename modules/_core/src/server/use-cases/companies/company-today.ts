import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { dayIn } from '#domain/companies/day-in/day-in'
import { companyProfileRepo } from './_repo/company-profile.d1.repo'

// The one way to know what day «today» is in a company, `YYYY-MM-DD`, for the core and every module: its time zone
// decides it, never the browser of whoever asks nor the server. `at` is the instant the use case took at its start.
export async function companyToday(
  env: GlobalDbEnv,
  { company, at }: { company: { tenantId: string; shardId: string }; at: Date },
): Promise<string> {
  const profile = await (await companyProfileRepo(env, company.shardId)).find(company.tenantId)
  if (!profile) throw new Error('the company has no profile')

  return dayIn(profile.timeZone, at)
}
