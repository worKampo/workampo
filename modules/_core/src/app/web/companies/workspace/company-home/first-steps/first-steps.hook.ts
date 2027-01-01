import type { StepState } from '@workampo/ui/content'
import { useShellMemory } from '@workampo/ui/layout'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useMe } from '#app/use-cases/access/me.hook'
import {
  type ConfirmableStep,
  useConfirmStep,
} from '#app/use-cases/companies/first-steps/confirm-step/confirm-step.hook'
import { useReadFirstSteps } from '#app/use-cases/companies/first-steps/read-first-steps/read-first-steps.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { focusTitleIfLost } from '../../../../_shared/page-title-focus/page-title-focus'
import { useToast } from '../../../../_shared/toast/toast'

// Of the owner and the administrators of the whole company: whoever only administers a unit has no role here.
export const seesFirstSteps = (company: { role: string | null } | undefined) =>
  company?.role === 'owner' || company?.role === 'admin'

const BAND = 'band'

// The steps of a company as its home shows them. `steps` is undefined for whoever does not see them and when they
// could not be read, which `isHidden` tells apart.
export function useFirstSteps(slug: string) {
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { data: company } = useCompanyContext(slug)
  const { data: me } = useMe()
  const isHidden = company !== undefined && !seesFirstSteps(company)
  const { data } = useReadFirstSteps(slug, { enabled: seesFirstSteps(company) })
  // One each, so that one under way does not hold the other.
  const confirmations = {
    review_company: useConfirmStep('review_company'),
    organize_structure: useConfirmStep('organize_structure'),
  }
  const toast = useToast()
  const title = useRef<HTMLButtonElement>(null)
  // How each person sees the screen, in this browser: with the menu's memory, so signing out forgets it too.
  const memory = useShellMemory(`first-steps:${slug}:${me?.id ?? ''}`)

  const items = seesFirstSteps(company) ? data?.items : undefined
  const next = items?.find(({ isDone }) => !isDone)
  const steps = items?.map((step) => ({ key: step.key, state: stateOf(step, next) }))

  const confirm = (step: ConfirmableStep) => {
    const confirmation = confirmations[step]
    if (confirmation.isPending) return
    confirmation.mutate(slug, {
      // The button pressed is gone, and with the last step the whole band.
      onSuccess: () => focusTitleIfLost(() => title.current),
      onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
    })
  }
  const show = () => {
    memory.setOpen(BAND, true)
    title.current?.focus()
  }

  return {
    isHidden,
    steps,
    left: items?.filter(({ isDone }) => !isDone).length,
    open: memory.open[BAND] ?? true,
    setOpen: (open: boolean) => memory.setOpen(BAND, open),
    show,
    title,
    confirm,
    isConfirming: (step: ConfirmableStep) => confirmations[step].isPending,
  }
}

function stateOf<Step extends { isDone: boolean }>(step: Step, next: Step | undefined): StepState {
  if (step.isDone) return 'done'

  return step === next ? 'next' : 'later'
}
