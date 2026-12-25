import type { ViewOwner } from '../_repo/view.d1.repo'
import type { CompanyVariables } from '../require-member.middleware'

export type Company = CompanyVariables['company']

export const ownerOf = ({ tenantId, memberId }: Company): ViewOwner => ({ tenantId, memberId })
