import { confirmCompany } from '../../_api/first-steps.api'
import { useConfirmStep } from '../_shared/confirm-step'

export const useConfirmCompany = () => useConfirmStep('review_company', confirmCompany)
