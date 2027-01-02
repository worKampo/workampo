import { zValidator } from '@hono/zod-validator'
import { requestIdOf } from '@workampo/server/http/request-id'
import type { Context } from 'hono'
import { z } from 'zod'
import { isLimitValue } from '#domain/_shared/platform-setting/platform-setting'
import { parseReason } from '#domain/companies/platform-settings/_shared/change-reason'
import {
  type PlatformSettingKey,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings'
import { coreLimits } from '#module'
import type { AuditActor } from '../../../../_shared/_repo/audit-event.d1.repo'
import type { StaffVariables } from '../../../../access/require-staff.middleware'
import type { BoEnv } from '../../../../env'
import { CompaniesError } from '../../../errors'

// A figure, or null for no limit.
export const valueSchema = z.int().nullable()

// A body, refused like any other request that is not valid.
export const settingBody = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result) => {
    if (!result.success) throw new CompaniesError('companies.invalid_request')
  })

export const isSettingKey = (key: string): key is PlatformSettingKey =>
  (SETTING_KEYS as readonly string[]).includes(key)

export function checkedValue(key: PlatformSettingKey, value: number | null) {
  if (!isLimitValue(coreLimits[key], value)) throw new CompaniesError('companies.invalid_request')

  return value
}

export function checkedReason(text: string) {
  const reason = parseReason(text)
  if (reason === null) throw new CompaniesError('companies.invalid_request')

  return reason
}

// Who of the team asks, as the history keeps it.
export const staffActor = (c: Context<BoEnv & { Variables: StaffVariables }>): AuditActor => ({
  userId: c.var.staff.userId,
  requestId: requestIdOf(c),
})

// The row of a general setting has an id too, but it is only known by its key.
export const isException = (row?: { tenantId: string | null; userId: string | null }) =>
  row !== undefined && (row.tenantId !== null || row.userId !== null)
