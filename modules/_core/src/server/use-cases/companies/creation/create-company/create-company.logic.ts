import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import { newId } from '@workampo/server/crypto/uuid'
import { UniqueViolationError } from '@workampo/server/db/unique-violation-error'
import { newAltKey } from '#domain/_shared/alt-key/alt-key'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import { hitRateLimit } from '../../../_shared/rate-limit/rate-limit'
import { NEW_COMPANY_SHARD_ID } from '../../../_shared/tenancy/_shared/placement'
import {
  commitGlobalCreation,
  isCompanyAltKeyTaken,
  slugExists,
  userHasName,
} from '../../_repo/company-creation.d1.repo'
import { companyCreationRequestRepo } from '../../_repo/company-creation-request.d1.repo'
import type { ShardCreation } from '../../_repo/company-shard-creation.d1.repo'
import { ownedUsage } from '../../_shared/company-usage'
import { CompaniesError } from '../../errors'
import { type CopiesEnv, sendPersonCopiesOrReport } from '../../person-copies'
import { completeInShard } from './create-company.complete-in-shard.logic'

type Env = CopiesEnv
type Limits = { perUser: number; perIp: number; windowSeconds: number }
type CreationRequest = {
  userId: string
  requestId: string
  idempotencyKey: string
  ipAddress: string
  body: {
    name: string
    slug: string
    defaultLanguage: ShardCreation['defaultLanguage']
    userName?: string | undefined
  }
}
type Created = NonNullable<
  Awaited<ReturnType<ReturnType<typeof companyCreationRequestRepo>['find']>>
>

// Idempotent by (user, key): a replay or a retry gets the same company, and finishes it in the shard if needed.
export async function createCompany(
  env: Env,
  { limits, request }: { limits: Limits; request: CreationRequest },
) {
  const { body } = request
  const bodyHash = await sha256Hex(
    JSON.stringify([body.name, body.slug, body.defaultLanguage, body.userName ?? null]),
  )
  const find = () => companyCreationRequestRepo(env).find(request)

  const created = (await find()) ?? (await createInGlobal(env, { limits, request, bodyHash, find }))
  if (created.bodyHash !== bodyHash) throw new CompaniesError('companies.idempotency_mismatch')

  await completeInShard(env, {
    company: created,
    userId: request.userId,
    requestId: request.requestId,
    defaultLanguage: body.defaultLanguage,
  })

  return { id: created.tenantId, slug: created.slug, name: created.name, altKey: created.altKey }
}

async function createInGlobal(
  env: Env,
  {
    limits,
    request,
    bodyHash,
    find,
  }: {
    limits: Limits
    request: CreationRequest
    bodyHash: string
    find: () => Promise<Created | undefined>
  },
): Promise<Created> {
  const { userId, body } = request
  if (!fits((await ownedUsage(env, [userId]))(userId))) {
    // The same request sent twice at once may have created the last one that fitted.
    const twin = await find()
    if (twin) return twin
    throw new CompaniesError('companies.owned_limit')
  }

  const now = new Date()
  const window = { purpose: 'company_create' as const, windowSeconds: limits.windowSeconds, now }
  const overLimit = await Promise.all([
    hitRateLimit(env, {
      ...window,
      subjectKind: 'user',
      subject: userId,
      threshold: limits.perUser,
    }),
    hitRateLimit(env, {
      ...window,
      subjectKind: 'ip',
      subject: request.ipAddress,
      threshold: limits.perIp,
    }),
  ])
  if (overLimit.some(Boolean)) throw new CompaniesError('companies.too_many_creations')

  // Without a name given, mine must be written already; with one, the write tells whether it was mine.
  if (!body.userName && !(await userHasName(env, userId)))
    throw new CompaniesError('companies.user_name_required')

  const company = {
    id: newId(now),
    slug: body.slug,
    name: body.name,
    shardId: NEW_COMPANY_SHARD_ID,
  }
  const memberId = newId(now)
  const commit = async () => {
    const altKey = await freeAltKey(env)
    const { nameWritten } = await commitGlobalCreation(env, {
      company: { ...company, altKey },
      memberId,
      userId,
      userName: body.userName,
      idempotencyKey: request.idempotencyKey,
      bodyHash,
      defaultLanguage: body.defaultLanguage,
      at: now.toISOString(),
    })

    return { altKey, nameWritten }
  }
  let committed: Awaited<ReturnType<typeof commit>>
  try {
    committed = await commit()
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    // The same request sent twice at once lost the race to itself.
    const raced = await find()
    if (raced) return raced
    if (await slugExists(env, body.slug))
      throw new CompaniesError('companies.slug_taken', { cause: error })

    // Another company took the code between its draw and the write: once more, with another one.
    committed = await commit()
  }
  // My first name was written with the company: the copies of my data in my other companies follow it.
  if (committed.nameWritten) await sendPersonCopiesOrReport(env, userId)

  return {
    bodyHash,
    tenantId: company.id,
    slug: company.slug,
    name: company.name,
    shardId: company.shardId,
    altKey: committed.altKey,
    memberId,
  }
}

// The code is drawn again while another company holds it. Two companies created at once could still draw
// the same one, a chance in 8·10⁷: the unique index refuses the second, and it is written with another.
const ALT_KEY_DRAWS = 20

async function freeAltKey(env: Env) {
  for (let draw = 0; draw < ALT_KEY_DRAWS; draw++) {
    const altKey = newAltKey()
    if (!(await isCompanyAltKeyTaken(env, altKey))) return altKey
  }

  throw new Error(`no free company code after ${ALT_KEY_DRAWS} draws`)
}
