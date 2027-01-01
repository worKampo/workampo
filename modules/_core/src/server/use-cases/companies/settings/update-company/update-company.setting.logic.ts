import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { isStale } from '../../../_shared/row-version'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { CompaniesError } from '../../errors'

type Profiles = Awaited<ReturnType<typeof companyProfileRepo>>
type Profile = NonNullable<Awaited<ReturnType<Profiles['find']>>>

export type SettingChange = {
  company: { tenantId: string; shardId: string }
  by: AuditActor
  limit: ChangeLimit
  // The one of the settings the change was made on; without it, the last one wins.
  version?: number | undefined
}

type Setting = {
  change: SettingChange
  // What the value may not be in this company, said before anything else.
  refuse?: (profile: Profile) => void
  holds: (profile: Profile) => boolean
  write: (
    profiles: Profiles,
    made: { tenantId: string; version: number | undefined; by: AuditActor; at: string },
  ) => Promise<number | undefined>
}

// One of the settings that share the company's row in its shard. The value it already has writes nothing, nor counts,
// whoever put it; made on an older version of the row, a 409. Answers the version the row is left with.
export async function saveSetting(
  env: GlobalDbEnv,
  { change: { company, by, limit, version }, refuse, holds, write }: Setting,
) {
  const { tenantId, shardId } = company
  const profiles = await companyProfileRepo(env, shardId)
  // The row, unless the change was made on an older one and has something to write.
  const read = async () => {
    const profile = await profiles.find(tenantId)
    if (!profile) throw new CompaniesError('companies.not_found')
    refuse?.(profile)
    if (!holds(profile) && isStale(profile, version))
      throw new CompaniesError('companies.stale_version')

    return profile
  }

  const current = await read()
  if (holds(current)) return current.version
  await countChange(env, { tenantId, area: 'settings', limit })
  for (;;) {
    const left = await write(profiles, { tenantId, version, by, at: new Date().toISOString() })
    if (left !== undefined) return left
    // Nothing written: another change came between the read and the write. With another value there now, only a change
    // without a version gets this far, and it is written again: the last one wins.
    const now = await read()
    if (holds(now)) return now.version
  }
}
