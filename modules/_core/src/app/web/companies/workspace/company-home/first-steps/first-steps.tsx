import { Link } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { StepCard, StepsBand } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { useFirstSteps } from './first-steps.hook'

type Steps = ReturnType<typeof useFirstSteps>
type StepKey = NonNullable<Steps['steps']>[number]['key']

const MINUTES: Record<StepKey, number> = {
  review_company: 1,
  organize_structure: 2,
  invite_team: 1,
}
const PAGES = {
  review_company: '/c/$slug/settings',
  organize_structure: '/c/$slug/structure',
} as const

// What is left to set a new company going (ticket #361). With nothing left it is gone for good.
export function FirstSteps({ slug, first }: { slug: string; first: Steps }) {
  const { t } = useTranslation('steps')
  const { steps, left } = first
  if (!steps || !left) return null
  const total = steps.length

  return (
    <StepsBand
      heading={t('first_steps.title')}
      progress={t('first_steps.progress', { done: total - left, total })}
      steps={steps.map(({ state }) => state)}
      open={first.open}
      onOpenChange={first.setOpen}
      titleRef={first.title}
    >
      {steps.map(({ key, state }, index) => (
        <StepCard
          key={key}
          number={index + 1}
          state={state}
          heading={t(`first_steps.${key}.title`)}
          position={t(`first_steps.position.${state}`, { number: index + 1, total })}
          done={t('first_steps.done')}
          time={t('first_steps.time', { minutes: MINUTES[key] })}
          actions={<StepActions slug={slug} step={key} first={first} isNext={state === 'next'} />}
        >
          {t(`first_steps.${key}.body`)}
        </StepCard>
      ))}
    </StepsBand>
  )
}

function StepActions({
  slug,
  step,
  first,
  isNext,
}: {
  slug: string
  step: StepKey
  first: Steps
  isNext: boolean
}) {
  const { t } = useTranslation('steps')
  // One primary button: the next step's.
  const className = buttonClassName({ variant: isNext ? 'primary' : 'secondary', size: 'small' })
  if (step === 'invite_team')
    return (
      <Link to="/c/$slug/team" params={{ slug }} search={{ panel: 'invite' }} className={className}>
        {t('first_steps.invite_team.go')}
      </Link>
    )

  return (
    <>
      <Link to={PAGES[step]} params={{ slug }} className={className}>
        {t(`first_steps.${step}.go`)}
      </Link>
      <Button
        variant="secondary"
        size="small"
        aria-busy={first.isConfirming(step)}
        onClick={() => first.confirm(step)}
      >
        {t(`first_steps.${step}.confirm`)}
      </Button>
    </>
  )
}
