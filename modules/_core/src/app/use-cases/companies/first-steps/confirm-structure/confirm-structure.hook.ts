import { confirmStructure } from '../../_api/first-steps.api'
import { useConfirmStep } from '../_shared/confirm-step'

export const useConfirmStructure = () => useConfirmStep('organize_structure', confirmStructure)
