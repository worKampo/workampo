import { type InvalidField, ProblemError } from '@workampo/server/http/problem-json'
import type { ErrorCode } from '#domain/errors'

type CompaniesErrorCode = Extract<ErrorCode, `companies.${string}`>

const COMPANIES_ERROR_STATUS: Record<CompaniesErrorCode, number> = {
  'companies.invalid_request': 400,
  'companies.invalid_slug': 400,
  'companies.reserved_slug': 400,
  'companies.user_name_required': 400,
  'companies.slug_taken': 409,
  'companies.idempotency_mismatch': 422,
  'companies.not_found': 404,
  'companies.too_many_creations': 429,
  'companies.forbidden': 403,
  'companies.unit_name_taken': 409,
  'companies.unit_move_cycle': 409,
  'companies.unit_inactive_parent': 409,
  'companies.unit_kind_misplaced': 409,
  'companies.unit_preview_stale': 409,
  'companies.no_access': 403,
  'companies.access_own': 403,
  'companies.access_owner': 403,
  'companies.receiver_unavailable': 409,
  'companies.leaving_interrupted': 409,
  'companies.role_not_held': 403,
  'companies.last_access': 409,
  'companies.member_leaving': 409,
  'companies.already_member': 409,
  'companies.already_invited': 409,
  'companies.too_many_invitations': 429,
  'companies.invitation_renewed_recently': 409,
  'companies.invitation_invalid': 409,
  'companies.invitation_expired': 409,
  'companies.invitation_last_access': 409,
  'companies.invitation_other_email': 403,
  'companies.stale_version': 409,
  'companies.change_superseded': 409,
  'companies.change_not_undoable': 409,
  'companies.view_name_taken': 409,
  'companies.too_many_views': 409,
  'companies.view_not_found': 404,
  'companies.people_limit': 409,
  'companies.places_limit': 409,
  'companies.owned_limit': 409,
  'companies.receiver_at_limit': 409,
  'companies.exception_exists': 409,
  'companies.already_requested': 409,
  'companies.request_answered': 409,
}

// The one error class of the companies domain: the code tells the cases apart.
export class CompaniesError extends ProblemError<ErrorCode> {
  override readonly code: CompaniesErrorCode

  constructor(
    code: CompaniesErrorCode,
    options?: ErrorOptions & {
      fields?: Readonly<Record<string, string>>
      errors?: readonly (InvalidField & { code: CompaniesErrorCode })[]
    },
  ) {
    const { fields, errors } = options ?? {}
    super({ code, status: COMPANIES_ERROR_STATUS[code], fields, errors }, options)
    this.code = code
  }
}
