import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isTimeZoneOf, type TimeZone } from '#domain/companies/countries/countries'
import { CompaniesError } from '../../errors'
import { type SettingChange, saveSetting } from './update-company.setting.logic'

// The zone that decides what day is today in the company, one of its country's. What is already kept is in UTC and
// does not change. The one the company already has writes nothing, nor counts.
export async function changeTimeZone(
  env: GlobalDbEnv,
  { timeZone, ...change }: SettingChange & { timeZone: string },
) {
  const configVersion = await saveSetting(env, {
    change,
    refuse: ({ country }) => {
      if (!isTimeZoneOf(country, timeZone)) throw new CompaniesError('companies.invalid_request')
    },
    holds: (profile) => profile.timeZone === timeZone,
    write: (profiles, made) => profiles.changeTimeZone({ ...made, value: timeZone as TimeZone }),
  })

  return { timeZone: timeZone as TimeZone, configVersion }
}
